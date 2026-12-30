import{f as P}from"./part-33C6JFHS.js";import"./part-6SNTF4GR.js";import"./part-GWGIPO65.js";import"./part-7E5DYXDK.js";import"./part-UTB52TDP.js";import"./part-35377PIA.js";import"./part-QVOHXNTY.js";import"./part-4MRRRNML.js";import"./part-3DJRBKPW.js";import{Fb as C,Z as h}from"./part-HK2PA4D7.js";import"./part-AYHZPDM5.js";var x=[["General",0],["Llenado",1],["Agua",15],["Sopladora",16],["Cuba",13],["Cortina",14],["Preformas",17],["Carton",18],["Robots",3],["CNC",4],["Fresado",10],["Cambio",11],["Cableado",12],["AMR",6],["Impact",8],["Pallets",9],["Encajonado",19],["Solapas",21],["Flejado",20],["Rodillos",22],["OmniPicker",23],["HMI",24],["Pupitre",25],["Muestreo",26],["Trazabilidad",27],["Estaciones",28],["Palets",29],["Apilador",30],["Puerta",31],["EntradaPET",32]],i=e=>Number(e.toPrecision(10));function b(e,t){let a=new C(40,1.7777777777777777,.04,350),n=new h;a.up.set(0,0,1);let c={camera:a,orbit:{target:n,update(){a.lookAt(n)}},invalidate(){}},s=.36/e,d=s/a.aspect;function p(l,o){P(c,l,0,o),a.updateMatrix();let f=a.matrix.elements.map(i);return"("+[0,4,8,12].map(r=>"("+f.slice(r,r+4).join(", ")+")").join(", ")+")"}return x.map(([l,o])=>{let f=p(o,0),r=['token projection = "perspective"',"float horizontalAperture = "+i(s),"float verticalAperture = "+i(d),"float focalLength = "+i(d/(2*Math.tan(a.fov*Math.PI/360))),"float2 clippingRange = ("+a.near+", "+a.far+")","float focusDistance = "+i(a.position.distanceTo(n)),"matrix4d xformOp:transform = "+f,'uniform token[] xformOpOrder = ["xformOp:transform"]'];if(o===23&&t>0){let u=[];for(let m=0;m<t;m+=2)u.push(m+": "+p(o,m));u.push(t+": "+p(o,t)),r.push(`matrix4d xformOp:transform.timeSamples = {
                `+u.join(`,
                `)+`
            }`)}return'        def Camera "Cam_'+l+`"
        {
            `+r.join(`
            `)+`
        }`}).join(`
`)}function g(e,t){let a="Cameras";for(;t?.children.some(s=>s.name===a);)a+="_";let n=Number.isFinite(e.end)?Math.min(e.end,1200):1200,c=b(e.unit||1,n);return'    def Scope "'+a+`"
    {
`+c+`
    }
`}export{g as cameraScope};
