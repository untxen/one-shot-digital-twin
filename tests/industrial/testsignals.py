"""Self-contained read-only integration tests. No industrial endpoint is contacted."""
import asyncio, json, socket, struct
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2] / 'server/industrial'))
from signals import Reader, extract
from asyncua import Server

def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1',0))
        return s.getsockname()[1]

async def opcua():
    addr=f'opc.tcp://127.0.0.1:{free_port()}/test/'
    server=Server()
    await server.init()
    server.set_endpoint(addr)
    i=await server.register_namespace('urn:easy-twin:test')
    cell=await server.nodes.objects.add_object(i,'Envasado')
    value=await cell.add_variable(i,'Grados',31.25)
    r=Reader()
    async with server:
        try:
            await r.open(dict(protocol='opcua',address=addr))
            obj=next(x for x in (await r.browse(''))['rows'] if x['name']=='Envasado')
            node=(await r.browse(obj['source']))['rows'][0]
            key=node['source']
            assert node['leaf'] and (await r.read([key]))[key]['value']==31.25
            await value.write_value(42.5)
            assert (await r.read([key]))[key]['value']==42.5
            print('OPC UA browse/read OK',key)
        finally:await r.close()

async def modbus():
    async def device(reader,writer):
        try:
            for fn,data in [(3,b'\x00\x7b'),(4,struct.pack('>f',6.25)),(2,b'\x01')]:
                req=await reader.readexactly(12)
                assert req[6:8]==bytes([2,fn])
                writer.write(req[:4]+struct.pack('>H',3+len(data))+req[6:8]+bytes([len(data)])+data)
                await writer.drain()
        finally:writer.close()
    port=free_port()
    r=Reader()
    async with await asyncio.start_server(device,'127.0.0.1',port):
        try:
            await r.open(dict(protocol='modbus',address=f'127.0.0.1:{port}',unit=2))
            values=await r.read(['hr:0','ir:1:f32','di:0'])
            assert [v.get('value') for v in values.values()]==[123,6.25,True],values
            print('Modbus TCP u16 + f32 + bit OK')
        finally:await r.close()

async def mqtt():
    async def broker(reader,writer):
        try:
            async def packet():
                head=await reader.readexactly(2)
                return head[0],await reader.readexactly(head[1])
            typ,_=await packet()
            assert typ==16
            writer.write(b'\x20\x02\x00\x00')
            await writer.drain()
            typ,data=await packet()
            assert typ==130
            payload=b'\x00\x04demo{"robot":{"axis":26.5}}'
            writer.write(b'\x90\x03'+data[:2]+b'\x00'+bytes([48,len(payload)])+payload)
            await writer.drain()
            await reader.read()
        finally:writer.close()
    port=free_port()
    r=Reader()
    async with await asyncio.start_server(broker,'127.0.0.1',port):
        try:
            await r.open(dict(protocol='mqtt',address=f'127.0.0.1:{port}',filter='demo'))
            for _ in range(50):
                if (await r.browse(''))['rows']:break
                await asyncio.sleep(.02)
            key='demo::robot.axis'
            assert (await r.read([key]))[key]['value']==26.5
            print('MQTT 3.1.1 + JSON OK')
        finally:await r.close()

async def main():
    await opcua()
    await modbus()
    await mqtt()

if __name__=='__main__':asyncio.run(main())
