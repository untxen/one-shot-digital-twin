"""Synthetic loopback data for testing the Easy Twin signal browser."""
import asyncio, math, time
from signals import logging
from asyncua import Server, ua

async def main():
    s=Server()
    await s.init()
    s.set_endpoint('opc.tcp://127.0.0.1:4862/Nova/')
    s.set_security_policy([ua.SecurityPolicyType.NoSecurity])
    i=await s.register_namespace('urn:easy-twin:nova')
    cell=await s.nodes.objects.add_object(i,'NovaCola')
    robot=await cell.add_object(i,'FANUC')
    j1=await robot.add_variable(ua.NodeId('Robot.J1',i),'J1',0.0)
    count=await cell.add_variable(ua.NodeId('Linea.Contador',i),'Contador',0)
    status=await cell.add_variable(ua.NodeId('Linea.Presencia',i),'Presencia',False)
    async with s:
        print('OPC UA local disponible en opc.tcp://127.0.0.1:4862/Nova/',flush=True)
        print('Objects / NovaCola / FANUC / J1  ·  '+j1.nodeid.to_string(),flush=True)
        start=time.monotonic()
        while True:
            t=time.monotonic()-start
            await j1.write_value(32*math.sin(1.3*t))
            await count.write_value(int(t*2))
            await status.write_value(t%2<1)
            await asyncio.sleep(.1)
if __name__=='__main__':
    try:asyncio.run(main())
    except KeyboardInterrupt:pass
