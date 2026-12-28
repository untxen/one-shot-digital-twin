"""Read-only industrial connectors for the local Easy Twin process. JSON lines over stdio."""
import asyncio, json, logging, math, os, re, struct, sys, time
from pathlib import Path
from urllib.parse import urlsplit
sys.path.insert(0,str(Path(__file__).resolve().parents[2] / '.telemetry'))
logging.disable(logging.CRITICAL)

def scalar(v):
    if isinstance(v, (int,float,bool)) and math.isfinite(v):
        return v
    if isinstance(v,str):
        return v[:2000]
    raise ValueError('Se requiere una señal escalar finita.')

def extract(raw,path):
    try:
        v=json.loads(raw)
    except ValueError:
        v=raw
    for part in path.split('.') if path else ():
        v=v[int(part)] if isinstance(v,list) else v[part]
    return scalar(v)

def host_port(text,port):
    u=urlsplit('//'+text)
    if not u.hostname or any([u.username,u.password,u.query,u.fragment,u.path]) or not re.fullmatch(r'[a-zA-Z0-9._:-]+',u.hostname):
        raise ValueError('Usa un host y un puerto, sin credenciales.')
    return u.hostname,u.port or port

async def modbus_read(client,source,unit):
    parts=source.lower().split(':')
    if len(parts) not in (2,3) or parts[0] not in ('hr','ir','di','coil'):
        raise ValueError('Dirección Modbus esperada, p. ej. hr:0:u16, ir:12:f32 o coil:2.')
    reg=parts[0]
    addr=int(parts[1])
    if not 0<=addr<=65535:
        raise ValueError('La dirección debe estar entre 0 y 65535.')
    if reg in ('coil','di'):
        fn=client.read_coils if reg=='coil' else client.read_discrete_inputs
        r=await fn(addr,count=1,device_id=unit)
        if r.isError(): raise ValueError('Error de lectura de bit.')
        return bool(r.bits[0])
    fmt=parts[2] if len(parts)==3 else 'u16'
    word=fmt.removesuffix('swap')
    code={'u16':'H','i16':'h','u32':'I','i32':'i','f32':'f','f64':'d'}[word]
    n=struct.calcsize('>'+code)//2
    fn=client.read_holding_registers if reg=='hr' else client.read_input_registers
    r=await fn(addr,count=n,device_id=unit)
    if r.isError(): raise ValueError('Error de lectura de registro.')
    data=r.registers[::-1] if fmt.endswith('swap') else r.registers
    return scalar(struct.unpack('>'+code,struct.pack('>'+str(n)+'H',*data))[0])

class Reader:
    def __init__(self):
        self.kind=None
        self.client=None
        self.messages={}
        self.subscribed=set()

    async def open(self,cfg):
        self.kind=kind=cfg['protocol']
        addr=cfg['address'].strip()
        self.cfg=cfg
        user,pwd=cfg.get('user'),cfg.get('password')
        if kind=='opcua':
            from asyncua import Client
            url=urlsplit(addr)
            if url.scheme!='opc.tcp' or not url.hostname or url.username or url.password:
                raise ValueError('Usa opc.tcp://host:4840/ruta sin usuario ni contraseña.')
            self.client=c=Client(url=addr,timeout=4)
            if cfg.get('secure'):
                from asyncua.crypto.security_policies import SecurityPolicyBasic256Sha256
                files=[os.getenv('AXIS_UA_'+k) for k in ('CERT','KEY','SERVER_CERT')]
                if not all(files):
                    raise ValueError('Configura AXIS_UA_CERT, AXIS_UA_KEY y AXIS_UA_SERVER_CERT en el servicio local.')
                await c.set_security(SecurityPolicyBasic256Sha256,files[0],files[1],server_certificate=files[2])
            elif user or pwd:
                raise ValueError('Selecciona el canal firmado y cifrado para usar credenciales.')
            if user:
                c.set_user(user)
                c.set_password(pwd or '')
            await c.connect()
        elif kind=='modbus':
            from pymodbus.client import AsyncModbusTcpClient
            self.unit=int(cfg.get('unit',1))
            if not 0<=self.unit<=255: raise ValueError('Unidad no válida.')
            host,port=host_port(addr,502)
            self.client=c=AsyncModbusTcpClient(host,port=port,timeout=2,retries=0)
            if not await c.connect(): raise ValueError('Modbus TCP sin conexión.')
        elif kind=='mqtt':
            import paho.mqtt.client as mqtt
            tls=cfg.get('secure')
            host,port=host_port(addr,8883 if tls else 1883)
            self.client=c=mqtt.Client(mqtt.CallbackAPIVersion.VERSION2)
            if tls: c.tls_set()
            elif pwd or user: raise ValueError('Activa TLS para usar credenciales.')
            if user: c.username_pw_set(user,pwd)
            if cfg.get('filter'): self.subscribed.add(cfg['filter'])
            def on_connect(client,userdata,flags,reason,properties):
                if not reason.is_failure:
                    for topic in tuple(self.subscribed):client.subscribe(topic)
            def on_message(client,userdata,msg):
                if len(msg.payload)>65536 or len(msg.topic)>512: return
                if len(self.messages)>=500 and msg.topic not in self.messages:
                    self.messages.pop(next(iter(self.messages)))
                self.messages[msg.topic]=(time.monotonic(),msg.payload.decode('utf-8','replace'))
            c.on_connect=on_connect
            c.on_message=on_message
            c.connect_async(host,port,30)
            c.loop_start()
            for _ in range(60):
                if c.is_connected():break
                await asyncio.sleep(.075)
            if not c.is_connected(): raise ValueError('No se pudo conectar al broker MQTT.')
        elif kind=='logix':
            from pycomm3 import LogixDriver
            if not re.fullmatch(r'[\w.-]+(?:/\d{1,3})?',addr):
                raise ValueError('Usa host o host/slot.')
            self.client=c=LogixDriver(addr,init_tags=True,init_program_tags=False)
            if not await asyncio.to_thread(c.open): raise ValueError('Logix no disponible.')
        elif kind=='ads':
            try:
                import pyads
            except (OSError,RuntimeError) as err:
                raise ValueError('Falta el runtime ADS de TwinCAT y su ruta al maestro EtherCAT.') from err
            net=cfg.get('net','')
            if not re.fullmatch(r'\d{1,3}(?:\.\d{1,3}){5}',net):raise ValueError('Usa un AMS Net ID de seis campos.')
            host,port=host_port(addr,851)
            self.client=c=pyads.Connection(net,port,host)
            await asyncio.to_thread(c.open)
            await asyncio.to_thread(c.read_state)
        else:
            raise ValueError('Protocolo no disponible.')
        return {'connected':True}

    async def browse(self,node,offset=0):
        c=self.client
        rows=[]
        if self.kind=='opcua':
            from asyncua import ua
            here=c.get_node(node) if node else c.nodes.objects
            for r in await here.get_children_descriptions():
                if r.NodeClass not in (ua.NodeClass.Variable,ua.NodeClass.Object): continue
                rows.append(dict(name=r.DisplayName.Text or r.BrowseName.Name,source=r.NodeId.to_string(),leaf=r.NodeClass==ua.NodeClass.Variable))
        elif self.kind=='mqtt':
            rows=[dict(name=t,source=t,leaf=True) for t in sorted(self.messages.copy())]
        elif self.kind=='logix':
            rows=[dict(name=k,source=k,leaf=True) for k in c.tags]
        elif self.kind=='ads':
            rows=[dict(name=x.name,source=x.name,leaf=True) for x in await asyncio.to_thread(c.get_all_symbols)]
        else:
            rows=[dict(name=n,source=a,leaf=True) for n,a in [('Holding register','hr:0:u16'),('Input register','ir:0:u16'),('Coil','coil:0'),('Entrada digital','di:0')]]
        return dict(rows=rows[offset:offset+100],total=len(rows))

    async def read(self,sources):
        c=self.client
        out={}
        if self.kind=='opcua' and sources:
            values=await c.read_attributes([c.get_node(k) for k in sources])
            for k,v in zip(sources,values):
                try:
                    v.StatusCode.check()
                    out[k]=dict(value=scalar(v.Value.Value))
                except Exception:
                    out[k]=dict(error=v.StatusCode.name if not v.StatusCode.is_good() else 'Tipo no escalar')
            return out
        for key in sources:
            try:
                if self.kind=='mqtt':
                    topic,_,field=key.partition('::')
                    if not c.is_connected():raise ValueError('Broker desconectado.')
                    if topic not in self.subscribed:
                        c.subscribe(topic)
                        self.subscribed.add(topic)
                    if topic not in self.messages: raise ValueError('Esperando mensaje.')
                    stamp,raw=self.messages[topic]
                    if time.monotonic()-stamp>max(5,int(self.cfg.get('interval',500))*.005):
                        raise ValueError('Sin muestras recientes.')
                    v=extract(raw,field)
                elif self.kind=='modbus':
                    v=await modbus_read(c,key,self.unit)
                elif self.kind=='logix':
                    result=await asyncio.to_thread(c.read,key)
                    if result.error:raise ValueError('Tag no disponible.')
                    v=scalar(result.value)
                elif self.kind=='ads':
                    v=scalar(await asyncio.to_thread(c.read_by_name,key))
                else:raise ValueError('Sin sesión.')
                out[key]=dict(value=v)
            except Exception as e:
                out[key]=dict(error=str(e)[:140] or type(e).__name__)
        return out

    async def close(self):
        if not self.client:return
        if self.kind=='opcua':await self.client.disconnect()
        elif self.kind=='mqtt':
            self.client.disconnect()
            self.client.loop_stop()
        else:self.client.close()

async def main():
    r=Reader()
    try:
        while True:
            line=await asyncio.to_thread(sys.stdin.buffer.readline)
            if not line:break
            try:
                req=json.loads(line)
                op=req['op']
                if op=='close':break
                if op=='open' and not r.kind:fn=r.open(req['profile'])
                elif op=='browse':fn=r.browse(req.get('node'),max(0,int(req.get('offset',0))))
                elif op=='read':fn=r.read(req['sources'][:64])
                else:raise ValueError('Operación no disponible.')
                answer=await asyncio.wait_for(fn,10)
            except Exception as e:
                if isinstance(e,ImportError):msg='Faltan dependencias. Ejecuta Preparar conexiones.cmd o instala requirements.txt.'
                elif isinstance(e,ValueError):msg=str(e)[:200]
                else:msg=type(e).__name__+' al leer el equipo. Comprueba el perfil, las rutas y las credenciales.'
                answer=dict(error=msg)
            print(json.dumps(answer,allow_nan=False),flush=True)
    finally:
        try:await asyncio.wait_for(r.close(),3)
        except Exception:pass

if __name__=='__main__':asyncio.run(main())
