import{f as P}from"./part-UWN3WB62.js";import"./part-UX7KD5XC.js";import"./part-OMQK43LT.js";import"./part-TSMEIR76.js";import"./part-YHADEZOY.js";import"./part-42KA4T34.js";import{Z as h,zb as C}from"./part-MECEV2YD.js";import"./part-AYHZPDM5.js";var b=[["General",0],["Llenado",1],["Agua",15],["Sopladora",16],["Cuba",13],["Cortina",14],["Preformas",17],["Carton",18],["Robots",3],["CNC",4],["Fresado",10],["Cambio",11],["Cableado",12],["AMR",6],["Impact",8],["Pallets",9],["Encajonado",19],["Solapas",21],["Flejado",20],["Rodillos",22],["OmniPicker",23],["HMI",24],["Pupitre",25],["Muestreo",26],["Trazabilidad",27],["Estaciones",28],["Palets",29],["Apilador",30],["Puerta",31],["EntradaPET",32]],f=n=>Number(n.toPrecision(10));function j(n,r){let a=new C(40,1.7777777777777777,.04,350),o=new h;a.up.set(0,0,1);let i={camera:a,orbit:{target:o,update(){a.lookAt(o)}},invalidate(){}},l=.36/n,t=l/a.aspect;function s(c,e){P(i,c,0,e),a.updateMatrix();let u=a.matrix.elements.map(f);return"("+[0,4,8,12].map(m=>"("+u.slice(m,m+4).join(", ")+")").join(", ")+")"}return b.map(([c,e])=>{let u=s(e,0),m=['token projection = "perspective"',"float horizontalAperture = "+f(l),"float verticalAperture = "+f(t),"float focalLength = "+f(t/(2*Math.tan(a.fov*Math.PI/360))),"float2 clippingRange = ("+a.near+", "+a.far+")","float focusDistance = "+f(a.position.distanceTo(o)),"matrix4d xformOp:transform = "+u,'uniform token[] xformOpOrder = ["xformOp:transform"]'];if(e===23&&r>0){let d=[];for(let p=0;p<r;p+=2)d.push(p+": "+s(e,p));d.push(r+": "+s(e,r)),m.push(`matrix4d xformOp:transform.timeSamples = {
                `+d.join(`,
                `)+`
            }`)}return'        def Camera "Cam_'+c+`"
        {
            `+m.join(`
            `)+`
        }`}).join(`
`)}function g(n,r){let a=n.slice(0,512).match(/\n    defaultPrim = "([^"]+)"/)?.[1];if(!a||r.source)return n;let o=n.indexOf(`
def Xform "`+a+'"');if(o<0)return n;let i=n.indexOf(`
{
`,o);if(i<0)return n;let l=r.root.children.find(e=>e.name===a)||r.root.children[0],t="Cameras";for(;l?.children.some(e=>e.name===t);)t+="_";let s=Number.isFinite(r.end)?Math.min(r.end,1200):1200,c=j(r.unit||1,s);return n.slice(0,i+3)+'    def Scope "'+t+`"
    {
`+c+`
    }
`+n.slice(i+3)}export{g as addIsaacCameras};
