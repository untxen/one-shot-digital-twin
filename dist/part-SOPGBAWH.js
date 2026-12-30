import{$ as j,$b as $,Aa as Zt,C as _e,Ca as un,D as Se,E as rn,F as cn,G as Xt,H as ut,Ha as Ft,I as pt,K as ht,L as an,M as ln,N as fn,O as Yt,P as Kt,ba as N,d as Be,e as on,f as sn,ka as K,qa as ot,ra as Y,ta as Tt,v as it}from"./part-FGUHXYQ6.js";import{b as ui}from"./part-AYHZPDM5.js";var gt=Math.pow(2,-24),Mt=Symbol("SKIP_GENERATION"),Wt={strategy:0,maxDepth:40,maxLeafSize:10,useSharedArrayBuffer:!1,setBoundingBox:!0,onProgress:null,indirect:!1,verbose:!0,range:null,[Mt]:!1};var W=class{constructor(){this.min=1/0,this.max=-1/0}setFromPointsField(t,e){let n=1/0,o=-1/0;for(let c=0,s=t.length;c<s;c++){let r=t[c][e];n=r<n?r:n,o=r>o?r:o}this.min=n,this.max=o}setFromPoints(t,e){let n=1/0,o=-1/0;for(let c=0,s=e.length;c<s;c++){let a=e[c],r=t.dot(a);n=r<n?r:n,o=r>o?r:o}this.min=n,this.max=o}isSeparated(t){return this.min>t.max||t.min>this.max}};W.prototype.setFromBox=(function(){let i=new N;return function(e,n){let o=n.min,c=n.max,s=1/0,a=-1/0;for(let r=0;r<=1;r++)for(let d=0;d<=1;d++)for(let u=0;u<=1;u++){i.x=o.x*r+c.x*(1-r),i.y=o.y*d+c.y*(1-d),i.z=o.z*u+c.z*(1-u);let f=e.dot(i);s=Math.min(f,s),a=Math.max(f,a)}this.min=s,this.max=a}})();var pi=(function(){let i=new N,t=new N,e=new N;return function(o,c,s){let a=o.start,r=i,d=c.start,u=t;e.subVectors(a,d),i.subVectors(o.end,o.start),t.subVectors(c.end,c.start);let f=e.dot(u),l=u.dot(r),p=u.dot(u),T=e.dot(r),A=r.dot(r)*p-l*l,g,m;A!==0?g=(f*l-T*p)/A:g=0,m=(f+g*l)/p,s.x=g,s.y=m}})(),Rt=(function(){let i=new j,t=new N,e=new N;return function(o,c,s,a){pi(o,c,i);let r=i.x,d=i.y;if(r>=0&&r<=1&&d>=0&&d<=1){o.at(r,s),c.at(d,a);return}else if(r>=0&&r<=1){d<0?c.at(0,a):c.at(1,a),o.closestPointToPoint(a,!0,s);return}else if(d>=0&&d<=1){r<0?o.at(0,s):o.at(1,s),c.closestPointToPoint(s,!0,a);return}else{let u;r<0?u=o.start:u=o.end;let f;d<0?f=c.start:f=c.end;let l=t,p=e;if(o.closestPointToPoint(f,!0,t),c.closestPointToPoint(u,!0,e),l.distanceToSquared(f)<=p.distanceToSquared(u)){s.copy(l),a.copy(f);return}else{s.copy(u),a.copy(p);return}}}})(),pn=(function(){let i=new N,t=new N,e=new Zt,n=new $;return function(c,s){let{radius:a,center:r}=c,{a:d,b:u,c:f}=s;if(n.start=d,n.end=u,n.closestPointToPoint(r,!0,i).distanceTo(r)<=a||(n.start=d,n.end=f,n.closestPointToPoint(r,!0,i).distanceTo(r)<=a)||(n.start=u,n.end=f,n.closestPointToPoint(r,!0,i).distanceTo(r)<=a))return!0;let v=s.getPlane(e);if(Math.abs(v.distanceToPoint(r))<=a){let g=v.projectPoint(r,t);if(s.containsPoint(g))return!0}return!1}})();var di=["x","y","z"],et=1e-15,dn=et*et;function J(i){return Math.abs(i)<et}var X=class extends ot{constructor(...t){super(...t),this.isExtendedTriangle=!0,this.satAxes=new Array(4).fill().map(()=>new N),this.satBounds=new Array(4).fill().map(()=>new W),this.points=[this.a,this.b,this.c],this.plane=new Zt,this.isDegenerateIntoSegment=!1,this.isDegenerateIntoPoint=!1,this.degenerateSegment=new $,this.needsUpdate=!0}intersectsSphere(t){return pn(t,this)}update(){let t=this.a,e=this.b,n=this.c,o=this.points,c=this.satAxes,s=this.satBounds,a=c[0],r=s[0];this.getNormal(a),r.setFromPoints(a,o);let d=c[1],u=s[1];d.subVectors(t,e),u.setFromPoints(d,o);let f=c[2],l=s[2];f.subVectors(e,n),l.setFromPoints(f,o);let p=c[3],T=s[3];p.subVectors(n,t),T.setFromPoints(p,o);let v=d.length(),A=f.length(),g=p.length();this.isDegenerateIntoPoint=!1,this.isDegenerateIntoSegment=!1,v<et?A<et||g<et?this.isDegenerateIntoPoint=!0:(this.isDegenerateIntoSegment=!0,this.degenerateSegment.start.copy(t),this.degenerateSegment.end.copy(n)):A<et?g<et?this.isDegenerateIntoPoint=!0:(this.isDegenerateIntoSegment=!0,this.degenerateSegment.start.copy(e),this.degenerateSegment.end.copy(t)):g<et&&(this.isDegenerateIntoSegment=!0,this.degenerateSegment.start.copy(n),this.degenerateSegment.end.copy(e)),this.plane.setFromNormalAndCoplanarPoint(a,t),this.needsUpdate=!1}};X.prototype.closestPointToSegment=(function(){let i=new N,t=new N,e=new $;return function(o,c=null,s=null){let{start:a,end:r}=o,d=this.points,u,f=1/0;for(let l=0;l<3;l++){let p=(l+1)%3;e.start.copy(d[l]),e.end.copy(d[p]),Rt(e,o,i,t),u=i.distanceToSquared(t),u<f&&(f=u,c&&c.copy(i),s&&s.copy(t))}return this.closestPointToPoint(a,i),u=a.distanceToSquared(i),u<f&&(f=u,c&&c.copy(i),s&&s.copy(a)),this.closestPointToPoint(r,i),u=r.distanceToSquared(i),u<f&&(f=u,c&&c.copy(i),s&&s.copy(r)),Math.sqrt(f)}})();X.prototype.intersectsTriangle=(function(){let i=new X,t=new W,e=new W,n=new N,o=new N,c=new N,s=new N,a=new $,r=new $,d=new N,u=new j,f=new j;function l(x,y,h,b){let w=n;!x.isDegenerateIntoPoint&&!x.isDegenerateIntoSegment?w.copy(x.plane.normal):w.copy(y.plane.normal);let S=x.satBounds,P=x.satAxes;for(let B=1;B<4;B++){let E=S[B],D=P[B];if(t.setFromPoints(D,y.points),E.isSeparated(t)||(s.copy(w).cross(D),t.setFromPoints(s,x.points),e.setFromPoints(s,y.points),t.isSeparated(e)))return!1}let _=y.satBounds,I=y.satAxes;for(let B=1;B<4;B++){let E=_[B],D=I[B];if(t.setFromPoints(D,x.points),E.isSeparated(t)||(s.crossVectors(w,D),t.setFromPoints(s,x.points),e.setFromPoints(s,y.points),t.isSeparated(e)))return!1}return h&&(b||console.warn("ExtendedTriangle.intersectsTriangle: Triangles are coplanar which does not support an output edge. Setting edge to 0, 0, 0."),h.start.set(0,0,0),h.end.set(0,0,0)),!0}function p(x,y,h,b,w,S,P,_,I,B,E){let D=P/(P-_);B.x=b+(w-b)*D,E.start.subVectors(y,x).multiplyScalar(D).add(x),D=P/(P-I),B.y=b+(S-b)*D,E.end.subVectors(h,x).multiplyScalar(D).add(x)}function T(x,y,h,b,w,S,P,_,I,B,E){if(w>0)p(x.c,x.a,x.b,b,y,h,I,P,_,B,E);else if(S>0)p(x.b,x.a,x.c,h,y,b,_,P,I,B,E);else if(_*I>0||P!=0)p(x.a,x.b,x.c,y,h,b,P,_,I,B,E);else if(_!=0)p(x.b,x.a,x.c,h,y,b,_,P,I,B,E);else if(I!=0)p(x.c,x.a,x.b,b,y,h,I,P,_,B,E);else return!0;return!1}function v(x,y,h,b){let w=y.degenerateSegment,S=x.plane.distanceToPoint(w.start),P=x.plane.distanceToPoint(w.end);return J(S)?J(P)?l(x,y,h,b):(h&&(h.start.copy(w.start),h.end.copy(w.start)),x.containsPoint(w.start)):J(P)?(h&&(h.start.copy(w.end),h.end.copy(w.end)),x.containsPoint(w.end)):x.plane.intersectLine(w,n)!=null?(h&&(h.start.copy(n),h.end.copy(n)),x.containsPoint(n)):!1}function A(x,y,h){let b=y.a;return J(x.plane.distanceToPoint(b))&&x.containsPoint(b)?(h&&(h.start.copy(b),h.end.copy(b)),!0):!1}function g(x,y,h){let b=x.degenerateSegment,w=y.a;return b.closestPointToPoint(w,!0,n),w.distanceToSquared(n)<dn?(h&&(h.start.copy(w),h.end.copy(w)),!0):!1}function m(x,y,h,b){if(x.isDegenerateIntoSegment)if(y.isDegenerateIntoSegment){let w=x.degenerateSegment,S=y.degenerateSegment,P=o,_=c;w.delta(P),S.delta(_);let I=n.subVectors(S.start,w.start),B=P.x*_.y-P.y*_.x;if(J(B))return!1;let E=(I.x*_.y-I.y*_.x)/B,D=-(P.x*I.y-P.y*I.x)/B;if(E<0||E>1||D<0||D>1)return!1;let F=w.start.z+P.z*E,k=S.start.z+_.z*D;return J(F-k)?(h&&(h.start.copy(w.start).addScaledVector(P,E),h.end.copy(w.start).addScaledVector(P,E)),!0):!1}else return y.isDegenerateIntoPoint?g(x,y,h):v(y,x,h,b);else{if(x.isDegenerateIntoPoint)return y.isDegenerateIntoPoint?y.a.distanceToSquared(x.a)<dn?(h&&(h.start.copy(x.a),h.end.copy(x.a)),!0):!1:y.isDegenerateIntoSegment?g(y,x,h):A(y,x,h);if(y.isDegenerateIntoPoint)return A(x,y,h);if(y.isDegenerateIntoSegment)return v(x,y,h,b)}}return function(y,h=null,b=!1){this.needsUpdate&&this.update(),y.isExtendedTriangle?y.needsUpdate&&y.update():(i.copy(y),i.update(),y=i);let w=m(this,y,h,b);if(w!==void 0)return w;let S=this.plane,P=y.plane,_=P.distanceToPoint(this.a),I=P.distanceToPoint(this.b),B=P.distanceToPoint(this.c);J(_)&&(_=0),J(I)&&(I=0),J(B)&&(B=0);let E=_*I,D=_*B;if(E>0&&D>0)return!1;let F=S.distanceToPoint(y.a),k=S.distanceToPoint(y.b),Gt=S.distanceToPoint(y.c);J(F)&&(F=0),J(k)&&(k=0),J(Gt)&&(Gt=0);let tn=F*k,en=F*Gt;if(tn>0&&en>0)return!1;o.copy(S.normal),c.copy(P.normal);let ve=o.cross(c),Ae=0,be=Math.abs(ve.x),nn=Math.abs(ve.y);nn>be&&(be=nn,Ae=1),Math.abs(ve.z)>be&&(Ae=2);let yt=di[Ae],si=this.a[yt],ri=this.b[yt],ci=this.c[yt],ai=y.a[yt],li=y.b[yt],fi=y.c[yt];if(T(this,si,ri,ci,E,D,_,I,B,u,a))return l(this,y,h,b);if(T(y,ai,li,fi,tn,en,F,k,Gt,f,r))return l(this,y,h,b);if(u.y<u.x){let we=u.y;u.y=u.x,u.x=we,d.copy(a.start),a.start.copy(a.end),a.end.copy(d)}if(f.y<f.x){let we=f.y;f.y=f.x,f.x=we,d.copy(r.start),r.start.copy(r.end),r.end.copy(d)}return u.y<f.x||f.y<u.x?!1:(h&&(f.x>u.x?h.start.copy(r.start):h.start.copy(a.start),f.y<u.y?h.end.copy(r.end):h.end.copy(a.end)),!0)}})();X.prototype.distanceToPoint=(function(){let i=new N;return function(e){return this.closestPointToPoint(e,i),e.distanceTo(i)}})();X.prototype.distanceToTriangle=(function(){let i=new N,t=new N,e=["a","b","c"],n=new $,o=new $;return function(s,a=null,r=null){let d=a||r?n:null;if(this.intersectsTriangle(s,d))return(a||r)&&(a&&d.getCenter(a),r&&d.getCenter(r)),0;let u=1/0;for(let f=0;f<3;f++){let l,p=e[f],T=s[p];this.closestPointToPoint(T,i),l=T.distanceToSquared(i),l<u&&(u=l,a&&a.copy(i),r&&r.copy(T));let v=this[p];s.closestPointToPoint(v,i),l=v.distanceToSquared(i),l<u&&(u=l,a&&a.copy(v),r&&r.copy(i))}for(let f=0;f<3;f++){let l=e[f],p=e[(f+1)%3];n.set(this[l],this[p]);for(let T=0;T<3;T++){let v=e[T],A=e[(T+1)%3];o.set(s[v],s[A]),Rt(n,o,i,t);let g=i.distanceToSquared(t);g<u&&(u=g,a&&a.copy(i),r&&r.copy(t))}}return Math.sqrt(u)}})();var H=class{constructor(t,e,n){this.isOrientedBox=!0,this.min=new N,this.max=new N,this.matrix=new K,this.invMatrix=new K,this.points=new Array(8).fill().map(()=>new N),this.satAxes=new Array(3).fill().map(()=>new N),this.satBounds=new Array(3).fill().map(()=>new W),this.alignedSatBounds=new Array(3).fill().map(()=>new W),this.needsUpdate=!1,t&&this.min.copy(t),e&&this.max.copy(e),n&&this.matrix.copy(n)}set(t,e,n){this.min.copy(t),this.max.copy(e),this.matrix.copy(n),this.needsUpdate=!0}copy(t){this.min.copy(t.min),this.max.copy(t.max),this.matrix.copy(t.matrix),this.needsUpdate=!0}};H.prototype.update=(function(){return function(){let t=this.matrix,e=this.min,n=this.max,o=this.points;for(let d=0;d<=1;d++)for(let u=0;u<=1;u++)for(let f=0;f<=1;f++){let l=1*d|2*u|4*f,p=o[l];p.x=d?n.x:e.x,p.y=u?n.y:e.y,p.z=f?n.z:e.z,p.applyMatrix4(t)}let c=this.satBounds,s=this.satAxes,a=o[0];for(let d=0;d<3;d++){let u=s[d],f=c[d],l=1<<d,p=o[l];u.subVectors(a,p),f.setFromPoints(u,o)}let r=this.alignedSatBounds;r[0].setFromPointsField(o,"x"),r[1].setFromPointsField(o,"y"),r[2].setFromPointsField(o,"z"),this.invMatrix.copy(this.matrix).invert(),this.needsUpdate=!1}})();H.prototype.intersectsBox=(function(){let i=new W;return function(e){this.needsUpdate&&this.update();let n=e.min,o=e.max,c=this.satBounds,s=this.satAxes,a=this.alignedSatBounds;if(i.min=n.x,i.max=o.x,a[0].isSeparated(i)||(i.min=n.y,i.max=o.y,a[1].isSeparated(i))||(i.min=n.z,i.max=o.z,a[2].isSeparated(i)))return!1;for(let r=0;r<3;r++){let d=s[r],u=c[r];if(i.setFromBox(d,e),u.isSeparated(i))return!1}return!0}})();H.prototype.intersectsTriangle=(function(){let i=new X,t=new Array(3),e=new W,n=new W,o=new N;return function(s){this.needsUpdate&&this.update(),s.isExtendedTriangle?s.needsUpdate&&s.update():(i.copy(s),i.update(),s=i);let a=this.satBounds,r=this.satAxes;t[0]=s.a,t[1]=s.b,t[2]=s.c;for(let l=0;l<3;l++){let p=a[l],T=r[l];if(e.setFromPoints(T,t),p.isSeparated(e))return!1}let d=s.satBounds,u=s.satAxes,f=this.points;for(let l=0;l<3;l++){let p=d[l],T=u[l];if(e.setFromPoints(T,f),p.isSeparated(e))return!1}for(let l=0;l<3;l++){let p=r[l];for(let T=0;T<4;T++){let v=u[T];if(o.crossVectors(p,v),e.setFromPoints(o,t),n.setFromPoints(o,f),e.isSeparated(n))return!1}}return!0}})();H.prototype.closestPointToPoint=(function(){return function(t,e){return this.needsUpdate&&this.update(),e.copy(t).applyMatrix4(this.invMatrix).clamp(this.min,this.max).applyMatrix4(this.matrix),e}})();H.prototype.distanceToPoint=(function(){let i=new N;return function(e){return this.closestPointToPoint(e,i),e.distanceTo(i)}})();H.prototype.distanceToBox=(function(){let i=["x","y","z"],t=new Array(12).fill().map(()=>new $),e=new Array(12).fill().map(()=>new $),n=new N,o=new N;return function(s,a=0,r=null,d=null){if(this.needsUpdate&&this.update(),this.intersectsBox(s))return(r||d)&&(s.getCenter(o),this.closestPointToPoint(o,n),s.closestPointToPoint(n,o),r&&r.copy(n),d&&d.copy(o)),0;let u=a*a,f=s.min,l=s.max,p=this.points,T=1/0;for(let A=0;A<8;A++){let g=p[A];o.copy(g).clamp(f,l);let m=g.distanceToSquared(o);if(m<T&&(T=m,r&&r.copy(g),d&&d.copy(o),m<u))return Math.sqrt(m)}let v=0;for(let A=0;A<3;A++)for(let g=0;g<=1;g++)for(let m=0;m<=1;m++){let x=(A+1)%3,y=(A+2)%3,h=g<<x|m<<y,b=1<<A|g<<x|m<<y,w=p[h],S=p[b];t[v].set(w,S);let _=i[A],I=i[x],B=i[y],E=e[v],D=E.start,F=E.end;D[_]=f[_],D[I]=g?f[I]:l[I],D[B]=m?f[B]:l[I],F[_]=l[_],F[I]=g?f[I]:l[I],F[B]=m?f[B]:l[I],v++}for(let A=0;A<=1;A++)for(let g=0;g<=1;g++)for(let m=0;m<=1;m++){o.x=A?l.x:f.x,o.y=g?l.y:f.y,o.z=m?l.z:f.z,this.closestPointToPoint(o,n);let x=o.distanceToSquared(n);if(x<T&&(T=x,r&&r.copy(n),d&&d.copy(o),x<u))return Math.sqrt(x)}for(let A=0;A<12;A++){let g=t[A];for(let m=0;m<12;m++){let x=e[m];Rt(g,x,n,o);let y=n.distanceToSquared(o);if(y<T&&(T=y,r&&r.copy(n),d&&d.copy(o),y<u))return Math.sqrt(y)}}return Math.sqrt(T)}})();var st=class{constructor(t){this._getNewPrimitive=t,this._primitives=[]}getPrimitive(){let t=this._primitives;return t.length===0?this._getNewPrimitive():t.pop()}releasePrimitive(t){this._primitives.push(t)}};var Pe=class extends st{constructor(){super(()=>new X)}},Z=new Pe;var Lt=new N,Ie=new N;function mn(i,t,e={},n=0,o=1/0){let c=n*n,s=o*o,a=1/0,r=null;if(i.shapecast({boundsTraverseOrder:u=>(Lt.copy(t).clamp(u.min,u.max),Lt.distanceToSquared(t)),intersectsBounds:(u,f,l)=>l<a&&l<s,intersectsTriangle:(u,f)=>{u.closestPointToPoint(t,Lt);let l=t.distanceToSquared(Lt);return l<a&&(Ie.copy(Lt),a=l,r=f),l<c}}),a===1/0)return null;let d=Math.sqrt(a);return e.point?e.point.copy(Ie):e.point=Ie.clone(),e.distance=d,e.faceIndex=r,e}function M(i,t){return t[i+15]===65535}function L(i,t){return t[i+6]}function z(i,t){return t[i+14]}function C(i){return i+8}function O(i,t){let e=t[i+6];return i+e*8}function rt(i,t){return t[i+7]}var $t=parseInt("187")>=169,xi=parseInt("187")<=161,dt=new N,mt=new N,xt=new N,Jt=new j,Qt=new j,jt=new j,xn=new N,yn=new N,hn=new N,Ct=new N;function yi(i,t,e,n,o,c,s,a){let r;if(c===on?r=i.intersectTriangle(n,e,t,!0,o):r=i.intersectTriangle(t,e,n,c!==sn,o),r===null)return null;let d=i.origin.distanceTo(o);return d<s||d>a?null:{distance:d,point:o.clone()}}function Tn(i,t,e,n,o,c,s,a,r,d,u){dt.fromBufferAttribute(t,c),mt.fromBufferAttribute(t,s),xt.fromBufferAttribute(t,a);let f=yi(i,dt,mt,xt,Ct,r,d,u);if(f){if(n){Jt.fromBufferAttribute(n,c),Qt.fromBufferAttribute(n,s),jt.fromBufferAttribute(n,a),f.uv=new j;let p=ot.getInterpolation(Ct,dt,mt,xt,Jt,Qt,jt,f.uv);$t||(f.uv=p)}if(o){Jt.fromBufferAttribute(o,c),Qt.fromBufferAttribute(o,s),jt.fromBufferAttribute(o,a),f.uv1=new j;let p=ot.getInterpolation(Ct,dt,mt,xt,Jt,Qt,jt,f.uv1);$t||(f.uv1=p),xi&&(f.uv2=f.uv1)}if(e){xn.fromBufferAttribute(e,c),yn.fromBufferAttribute(e,s),hn.fromBufferAttribute(e,a),f.normal=new N;let p=ot.getInterpolation(Ct,dt,mt,xt,xn,yn,hn,f.normal);f.normal.dot(i.direction)>0&&f.normal.multiplyScalar(-1),$t||(f.normal=p)}let l={a:c,b:s,c:a,normal:new N,materialIndex:0};if(ot.getNormal(dt,mt,xt,l.normal),f.face=l,f.faceIndex=c,$t){let p=new N;ot.getBarycoord(Ct,dt,mt,xt,p),f.barycoord=p}}return f}function gn(i){return i&&i.isMaterial?i.side:i}function vt(i,t,e,n,o,c,s){let a=n*3,r=a+0,d=a+1,u=a+2,{index:f,groups:l}=i;i.index&&(r=f.getX(r),d=f.getX(d),u=f.getX(u));let{position:p,normal:T,uv:v,uv1:A}=i.attributes;if(Array.isArray(t)){let g=n*3;for(let m=0,x=l.length;m<x;m++){let{start:y,count:h,materialIndex:b}=l[m];if(g>=y&&g<y+h){let w=gn(t[b]),S=Tn(e,p,T,v,A,r,d,u,w,c,s);if(S)if(S.faceIndex=n,S.face.materialIndex=b,o)o.push(S);else return S}}}else{let g=gn(t),m=Tn(e,p,T,v,A,r,d,u,g,c,s);if(m)if(m.faceIndex=n,m.face.materialIndex=0,o)o.push(m);else return m}return null}function U(i,t,e,n){let o=i.a,c=i.b,s=i.c,a=t,r=t+1,d=t+2;e&&(a=e.getX(a),r=e.getX(r),d=e.getX(d)),o.x=n.getX(a),o.y=n.getY(a),o.z=n.getZ(a),c.x=n.getX(r),c.y=n.getY(r),c.z=n.getZ(r),s.x=n.getX(d),s.y=n.getY(d),s.z=n.getZ(d)}function An(i,t,e,n,o,c,s,a){let{geometry:r,_indirectBuffer:d}=i;for(let u=n,f=n+o;u<f;u++)vt(r,t,e,u,c,s,a)}function bn(i,t,e,n,o,c,s){let{geometry:a,_indirectBuffer:r}=i,d=1/0,u=null;for(let f=n,l=n+o;f<l;f++){let p;p=vt(a,t,e,f,null,c,s),p&&p.distance<d&&(u=p,d=p.distance)}return u}function wn(i,t,e,n,o,c,s){let{geometry:a}=e,{index:r}=a,d=a.attributes.position;for(let u=i,f=t+i;u<f;u++){let l;if(l=u,U(s,l*3,r,d),s.needsUpdate=!0,n(s,l,o,c))return!0}return!1}function Bn(i,t=null){t&&Array.isArray(t)&&(t=new Set(t));let e=i.geometry,n=e.index?e.index.array:null,o=e.attributes.position,c,s,a,r,d=0,u=i._roots;for(let l=0,p=u.length;l<p;l++)c=u[l],s=new Uint32Array(c),a=new Uint16Array(c),r=new Float32Array(c),f(0,d),d+=c.byteLength;function f(l,p,T=!1){let v=l*2;if(M(v,a)){let A=L(l,s),g=z(v,a),m=1/0,x=1/0,y=1/0,h=-1/0,b=-1/0,w=-1/0;for(let S=3*A,P=3*(A+g);S<P;S++){let _=n[S],I=o.getX(_),B=o.getY(_),E=o.getZ(_);I<m&&(m=I),I>h&&(h=I),B<x&&(x=B),B>b&&(b=B),E<y&&(y=E),E>w&&(w=E)}return r[l+0]!==m||r[l+1]!==x||r[l+2]!==y||r[l+3]!==h||r[l+4]!==b||r[l+5]!==w?(r[l+0]=m,r[l+1]=x,r[l+2]=y,r[l+3]=h,r[l+4]=b,r[l+5]=w,!0):!1}else{let A=C(l),g=O(l,s),m=T,x=!1,y=!1;if(t){if(!m){let _=A/8+p/32,I=g/8+p/32;x=t.has(_),y=t.has(I),m=!x&&!y}}else x=!0,y=!0;let h=m||x,b=m||y,w=!1;h&&(w=f(A,p,m));let S=!1;b&&(S=f(g,p,m));let P=w||S;if(P)for(let _=0;_<3;_++){let I=A+_,B=g+_,E=r[I],D=r[I+3],F=r[B],k=r[B+3];r[l+_]=E<F?E:F,r[l+_+3]=D>k?D:k}return P}}}function Q(i,t,e,n,o){let c,s,a,r,d,u,f=1/e.direction.x,l=1/e.direction.y,p=1/e.direction.z,T=e.origin.x,v=e.origin.y,A=e.origin.z,g=t[i],m=t[i+3],x=t[i+1],y=t[i+3+1],h=t[i+2],b=t[i+3+2];return f>=0?(c=(g-T)*f,s=(m-T)*f):(c=(m-T)*f,s=(g-T)*f),l>=0?(a=(x-v)*l,r=(y-v)*l):(a=(y-v)*l,r=(x-v)*l),c>r||a>s||((a>c||isNaN(c))&&(c=a),(r<s||isNaN(s))&&(s=r),p>=0?(d=(h-A)*p,u=(b-A)*p):(d=(b-A)*p,u=(h-A)*p),c>u||d>s)?!1:((d>c||c!==c)&&(c=d),(u<s||s!==s)&&(s=u),c<=o&&s>=n)}var Ee=class{constructor(){this.float32Array=null,this.uint16Array=null,this.uint32Array=null;let t=[],e=null;this.setBuffer=n=>{e&&t.push(e),e=n,this.float32Array=new Float32Array(n),this.uint16Array=new Uint16Array(n),this.uint32Array=new Uint32Array(n)},this.clearBuffer=()=>{e=null,this.float32Array=null,this.uint16Array=null,this.uint32Array=null,t.length!==0&&this.setBuffer(t.pop())}}},R=new Ee;function _n(i,t,e,n,o,c,s,a){let{geometry:r,_indirectBuffer:d}=i;for(let u=n,f=n+o;u<f;u++){let l=d?d[u]:u;vt(r,t,e,l,c,s,a)}}function Sn(i,t,e,n,o,c,s){let{geometry:a,_indirectBuffer:r}=i,d=1/0,u=null;for(let f=n,l=n+o;f<l;f++){let p;p=vt(a,t,e,r?r[f]:f,null,c,s),p&&p.distance<d&&(u=p,d=p.distance)}return u}function Pn(i,t,e,n,o,c,s){let{geometry:a}=e,{index:r}=a,d=a.attributes.position;for(let u=i,f=t+i;u<f;u++){let l;if(l=e.resolveTriangleIndex(u),U(s,l*3,r,d),s.needsUpdate=!0,n(s,l,o,c))return!0}return!1}function In(i,t,e,n,o,c,s){R.setBuffer(i._roots[t]),De(0,i,e,n,o,c,s),R.clearBuffer()}function De(i,t,e,n,o,c,s){let{float32Array:a,uint16Array:r,uint32Array:d}=R,u=i*2;if(M(u,r)){let l=L(i,d),p=z(u,r);An(t,e,n,l,p,o,c,s)}else{let l=C(i);Q(l,a,n,c,s)&&De(l,t,e,n,o,c,s);let p=O(i,d);Q(p,a,n,c,s)&&De(p,t,e,n,o,c,s)}}var hi=["x","y","z"];function En(i,t,e,n,o,c){R.setBuffer(i._roots[t]);let s=Ne(0,i,e,n,o,c);return R.clearBuffer(),s}function Ne(i,t,e,n,o,c){let{float32Array:s,uint16Array:a,uint32Array:r}=R,d=i*2;if(M(d,a)){let f=L(i,r),l=z(d,a);return bn(t,e,n,f,l,o,c)}else{let f=rt(i,r),l=hi[f],T=n.direction[l]>=0,v,A;T?(v=C(i),A=O(i,r)):(v=O(i,r),A=C(i));let m=Q(v,s,n,o,c)?Ne(v,t,e,n,o,c):null;if(m){let h=m.point[l];if(T?h<=s[A+f]:h>=s[A+f+3])return m}let y=Q(A,s,n,o,c)?Ne(A,t,e,n,o,c):null;return m&&y?m.distance<=y.distance?m:y:m||y||null}}function V(i,t,e){return e.min.x=t[i],e.min.y=t[i+1],e.min.z=t[i+2],e.max.x=t[i+3],e.max.y=t[i+4],e.max.z=t[i+5],e}function Fe(i){let t=-1,e=-1/0;for(let n=0;n<3;n++){let o=i[n+3]-i[n];o>e&&(e=o,t=n)}return t}function Me(i,t){t.set(i)}function Re(i,t,e){let n,o;for(let c=0;c<3;c++){let s=c+3;n=i[c],o=t[c],e[c]=n<o?n:o,n=i[s],o=t[s],e[s]=n>o?n:o}}function Ot(i,t,e){for(let n=0;n<3;n++){let o=t[i+2*n],c=t[i+2*n+1],s=o-c,a=o+c;s<e[n]&&(e[n]=s),a>e[n+3]&&(e[n+3]=a)}}function At(i){let t=i[3]-i[0],e=i[4]-i[1],n=i[5]-i[2];return 2*(t*e+e*n+n*t)}function zt(i){return i.index?i.index.count:i.attributes.position.count}function ct(i){return zt(i)/3}function Le(i,t=ArrayBuffer){return i>65535?new Uint32Array(new t(4*i)):new Uint16Array(new t(2*i))}function Dn(i,t){if(!i.index){let e=i.attributes.position.count,n=t.useSharedArrayBuffer?SharedArrayBuffer:ArrayBuffer,o=Le(e,n);i.setIndex(new Tt(o,1));for(let c=0;c<e;c++)o[c]=c}}function Ti(i,t,e){let n=zt(i)/e,o=t||i.drawRange,c=o.start/e,s=(o.start+o.count)/e,a=Math.max(0,c),r=Math.min(n,s)-a;return{offset:Math.floor(a),count:Math.floor(r)}}function gi(i,t){return i.groups.map(e=>({offset:e.start/t,count:e.count/t}))}function Ce(i,t,e){let n=Ti(i,t,e),o=gi(i,e);if(!o.length)return[n];let c=[],s=n.offset,a=n.offset+n.count,r=zt(i)/e,d=[];for(let l of o){let{offset:p,count:T}=l,v=p,A=isFinite(T)?T:r-p,g=p+A;v<a&&g>s&&(d.push({pos:Math.max(s,v),isStart:!0}),d.push({pos:Math.min(a,g),isStart:!1}))}d.sort((l,p)=>l.pos!==p.pos?l.pos-p.pos:l.type==="end"?-1:1);let u=0,f=null;for(let l of d){let p=l.pos;u!==0&&p!==f&&c.push({offset:f,count:p-f}),u+=l.isStart?1:-1,f=p}return c}var te=new Y,bt=new X,wt=new X,Ut=new K,Nn=new H,ee=new H;function Fn(i,t,e,n){R.setBuffer(i._roots[t]);let o=Oe(0,i,e,n);return R.clearBuffer(),o}function Oe(i,t,e,n,o=null){let{float32Array:c,uint16Array:s,uint32Array:a}=R,r=i*2;if(o===null&&(e.boundingBox||e.computeBoundingBox(),Nn.set(e.boundingBox.min,e.boundingBox.max,n),o=Nn),M(r,s)){let u=t.geometry,f=u.index,l=u.attributes.position,p=e.index,T=e.attributes.position,v=L(i,a),A=z(r,s);if(Ut.copy(n).invert(),e.boundsTree)return V(i,c,ee),ee.matrix.copy(Ut),ee.needsUpdate=!0,e.boundsTree.shapecast({intersectsBounds:m=>ee.intersectsBox(m),intersectsTriangle:m=>{m.a.applyMatrix4(n),m.b.applyMatrix4(n),m.c.applyMatrix4(n),m.needsUpdate=!0;for(let x=v*3,y=(A+v)*3;x<y;x+=3)if(U(wt,x,f,l),wt.needsUpdate=!0,m.intersectsTriangle(wt))return!0;return!1}});{let g=ct(e);for(let m=v*3,x=(A+v)*3;m<x;m+=3){U(bt,m,f,l),bt.a.applyMatrix4(Ut),bt.b.applyMatrix4(Ut),bt.c.applyMatrix4(Ut),bt.needsUpdate=!0;for(let y=0,h=g*3;y<h;y+=3)if(U(wt,y,p,T),wt.needsUpdate=!0,bt.intersectsTriangle(wt))return!0}}}else{let u=C(i),f=O(i,a);return V(u,c,te),!!(o.intersectsBox(te)&&Oe(u,t,e,n,o)||(V(f,c,te),o.intersectsBox(te)&&Oe(f,t,e,n,o)))}}var ie=new K,ze=new H,Vt=new H,vi=new N,Ai=new N,bi=new N,wi=new N;function Mn(i,t,e,n={},o={},c=0,s=1/0){t.boundingBox||t.computeBoundingBox(),ze.set(t.boundingBox.min,t.boundingBox.max,e),ze.needsUpdate=!0;let a=i.geometry,r=a.attributes.position,d=a.index,u=t.attributes.position,f=t.index,l=Z.getPrimitive(),p=Z.getPrimitive(),T=vi,v=Ai,A=null,g=null;o&&(A=bi,g=wi);let m=1/0,x=null,y=null;return ie.copy(e).invert(),Vt.matrix.copy(ie),i.shapecast({boundsTraverseOrder:h=>ze.distanceToBox(h),intersectsBounds:(h,b,w)=>w<m&&w<s?(b&&(Vt.min.copy(h.min),Vt.max.copy(h.max),Vt.needsUpdate=!0),!0):!1,intersectsRange:(h,b)=>{if(t.boundsTree)return t.boundsTree.shapecast({boundsTraverseOrder:S=>Vt.distanceToBox(S),intersectsBounds:(S,P,_)=>_<m&&_<s,intersectsRange:(S,P)=>{for(let _=S,I=S+P;_<I;_++){U(p,3*_,f,u),p.a.applyMatrix4(e),p.b.applyMatrix4(e),p.c.applyMatrix4(e),p.needsUpdate=!0;for(let B=h,E=h+b;B<E;B++){U(l,3*B,d,r),l.needsUpdate=!0;let D=l.distanceToTriangle(p,T,A);if(D<m&&(v.copy(T),g&&g.copy(A),m=D,x=B,y=_),D<c)return!0}}}});{let w=ct(t);for(let S=0,P=w;S<P;S++){U(p,3*S,f,u),p.a.applyMatrix4(e),p.b.applyMatrix4(e),p.c.applyMatrix4(e),p.needsUpdate=!0;for(let _=h,I=h+b;_<I;_++){U(l,3*_,d,r),l.needsUpdate=!0;let B=l.distanceToTriangle(p,T,A);if(B<m&&(v.copy(T),g&&g.copy(A),m=B,x=_,y=S),B<c)return!0}}}}}),Z.releasePrimitive(l),Z.releasePrimitive(p),m===1/0?null:(n.point?n.point.copy(v):n.point=v.clone(),n.distance=m,n.faceIndex=x,o&&(o.point?o.point.copy(g):o.point=g.clone(),o.point.applyMatrix4(ie),v.applyMatrix4(ie),o.distance=v.sub(o.point).length(),o.faceIndex=y),n)}function Rn(i,t=null){t&&Array.isArray(t)&&(t=new Set(t));let e=i.geometry,n=e.index?e.index.array:null,o=e.attributes.position,c,s,a,r,d=0,u=i._roots;for(let l=0,p=u.length;l<p;l++)c=u[l],s=new Uint32Array(c),a=new Uint16Array(c),r=new Float32Array(c),f(0,d),d+=c.byteLength;function f(l,p,T=!1){let v=l*2;if(M(v,a)){let A=L(l,s),g=z(v,a),m=1/0,x=1/0,y=1/0,h=-1/0,b=-1/0,w=-1/0;for(let S=A,P=A+g;S<P;S++){let _=3*i.resolveTriangleIndex(S);for(let I=0;I<3;I++){let B=_+I;B=n?n[B]:B;let E=o.getX(B),D=o.getY(B),F=o.getZ(B);E<m&&(m=E),E>h&&(h=E),D<x&&(x=D),D>b&&(b=D),F<y&&(y=F),F>w&&(w=F)}}return r[l+0]!==m||r[l+1]!==x||r[l+2]!==y||r[l+3]!==h||r[l+4]!==b||r[l+5]!==w?(r[l+0]=m,r[l+1]=x,r[l+2]=y,r[l+3]=h,r[l+4]=b,r[l+5]=w,!0):!1}else{let A=C(l),g=O(l,s),m=T,x=!1,y=!1;if(t){if(!m){let _=A/8+p/32,I=g/8+p/32;x=t.has(_),y=t.has(I),m=!x&&!y}}else x=!0,y=!0;let h=m||x,b=m||y,w=!1;h&&(w=f(A,p,m));let S=!1;b&&(S=f(g,p,m));let P=w||S;if(P)for(let _=0;_<3;_++){let I=A+_,B=g+_,E=r[I],D=r[I+3],F=r[B],k=r[B+3];r[l+_]=E<F?E:F,r[l+_+3]=D>k?D:k}return P}}}function Ln(i,t,e,n,o,c,s){R.setBuffer(i._roots[t]),Ue(0,i,e,n,o,c,s),R.clearBuffer()}function Ue(i,t,e,n,o,c,s){let{float32Array:a,uint16Array:r,uint32Array:d}=R,u=i*2;if(M(u,r)){let l=L(i,d),p=z(u,r);_n(t,e,n,l,p,o,c,s)}else{let l=C(i);Q(l,a,n,c,s)&&Ue(l,t,e,n,o,c,s);let p=O(i,d);Q(p,a,n,c,s)&&Ue(p,t,e,n,o,c,s)}}var Bi=["x","y","z"];function Cn(i,t,e,n,o,c){R.setBuffer(i._roots[t]);let s=Ve(0,i,e,n,o,c);return R.clearBuffer(),s}function Ve(i,t,e,n,o,c){let{float32Array:s,uint16Array:a,uint32Array:r}=R,d=i*2;if(M(d,a)){let f=L(i,r),l=z(d,a);return Sn(t,e,n,f,l,o,c)}else{let f=rt(i,r),l=Bi[f],T=n.direction[l]>=0,v,A;T?(v=C(i),A=O(i,r)):(v=O(i,r),A=C(i));let m=Q(v,s,n,o,c)?Ve(v,t,e,n,o,c):null;if(m){let h=m.point[l];if(T?h<=s[A+f]:h>=s[A+f+3])return m}let y=Q(A,s,n,o,c)?Ve(A,t,e,n,o,c):null;return m&&y?m.distance<=y.distance?m:y:m||y||null}}var oe=new Y,Bt=new X,_t=new X,Ht=new K,On=new H,se=new H;function zn(i,t,e,n){R.setBuffer(i._roots[t]);let o=He(0,i,e,n);return R.clearBuffer(),o}function He(i,t,e,n,o=null){let{float32Array:c,uint16Array:s,uint32Array:a}=R,r=i*2;if(o===null&&(e.boundingBox||e.computeBoundingBox(),On.set(e.boundingBox.min,e.boundingBox.max,n),o=On),M(r,s)){let u=t.geometry,f=u.index,l=u.attributes.position,p=e.index,T=e.attributes.position,v=L(i,a),A=z(r,s);if(Ht.copy(n).invert(),e.boundsTree)return V(i,c,se),se.matrix.copy(Ht),se.needsUpdate=!0,e.boundsTree.shapecast({intersectsBounds:m=>se.intersectsBox(m),intersectsTriangle:m=>{m.a.applyMatrix4(n),m.b.applyMatrix4(n),m.c.applyMatrix4(n),m.needsUpdate=!0;for(let x=v,y=A+v;x<y;x++)if(U(_t,3*t.resolveTriangleIndex(x),f,l),_t.needsUpdate=!0,m.intersectsTriangle(_t))return!0;return!1}});{let g=ct(e);for(let m=v,x=A+v;m<x;m++){let y=t.resolveTriangleIndex(m);U(Bt,3*y,f,l),Bt.a.applyMatrix4(Ht),Bt.b.applyMatrix4(Ht),Bt.c.applyMatrix4(Ht),Bt.needsUpdate=!0;for(let h=0,b=g*3;h<b;h+=3)if(U(_t,h,p,T),_t.needsUpdate=!0,Bt.intersectsTriangle(_t))return!0}}}else{let u=C(i),f=O(i,a);return V(u,c,oe),!!(o.intersectsBox(oe)&&He(u,t,e,n,o)||(V(f,c,oe),o.intersectsBox(oe)&&He(f,t,e,n,o)))}}var re=new K,ke=new H,kt=new H,_i=new N,Si=new N,Pi=new N,Ii=new N;function Un(i,t,e,n={},o={},c=0,s=1/0){t.boundingBox||t.computeBoundingBox(),ke.set(t.boundingBox.min,t.boundingBox.max,e),ke.needsUpdate=!0;let a=i.geometry,r=a.attributes.position,d=a.index,u=t.attributes.position,f=t.index,l=Z.getPrimitive(),p=Z.getPrimitive(),T=_i,v=Si,A=null,g=null;o&&(A=Pi,g=Ii);let m=1/0,x=null,y=null;return re.copy(e).invert(),kt.matrix.copy(re),i.shapecast({boundsTraverseOrder:h=>ke.distanceToBox(h),intersectsBounds:(h,b,w)=>w<m&&w<s?(b&&(kt.min.copy(h.min),kt.max.copy(h.max),kt.needsUpdate=!0),!0):!1,intersectsRange:(h,b)=>{if(t.boundsTree){let w=t.boundsTree;return w.shapecast({boundsTraverseOrder:S=>kt.distanceToBox(S),intersectsBounds:(S,P,_)=>_<m&&_<s,intersectsRange:(S,P)=>{for(let _=S,I=S+P;_<I;_++){let B=w.resolveTriangleIndex(_);U(p,3*B,f,u),p.a.applyMatrix4(e),p.b.applyMatrix4(e),p.c.applyMatrix4(e),p.needsUpdate=!0;for(let E=h,D=h+b;E<D;E++){let F=i.resolveTriangleIndex(E);U(l,3*F,d,r),l.needsUpdate=!0;let k=l.distanceToTriangle(p,T,A);if(k<m&&(v.copy(T),g&&g.copy(A),m=k,x=E,y=_),k<c)return!0}}}})}else{let w=ct(t);for(let S=0,P=w;S<P;S++){U(p,3*S,f,u),p.a.applyMatrix4(e),p.b.applyMatrix4(e),p.c.applyMatrix4(e),p.needsUpdate=!0;for(let _=h,I=h+b;_<I;_++){let B=i.resolveTriangleIndex(_);U(l,3*B,d,r),l.needsUpdate=!0;let E=l.distanceToTriangle(p,T,A);if(E<m&&(v.copy(T),g&&g.copy(A),m=E,x=_,y=S),E<c)return!0}}}}}),Z.releasePrimitive(l),Z.releasePrimitive(p),m===1/0?null:(n.point?n.point.copy(v):n.point=v.clone(),n.distance=m,n.faceIndex=x,o&&(o.point?o.point.copy(g):o.point=g.clone(),o.point.applyMatrix4(re),v.applyMatrix4(re),o.distance=v.sub(o.point).length(),o.faceIndex=y),n)}function qe(i,t,e){return i===null?null:(i.point.applyMatrix4(t.matrixWorld),i.distance=i.point.distanceTo(e.ray.origin),i.object=t,i)}function Vn(){return typeof SharedArrayBuffer<"u"}function ce(i,t,e,n,o){let c=1/0,s=1/0,a=1/0,r=-1/0,d=-1/0,u=-1/0,f=1/0,l=1/0,p=1/0,T=-1/0,v=-1/0,A=-1/0,g=i.offset||0;for(let m=(t-g)*6,x=(t+e-g)*6;m<x;m+=6){let y=i[m+0],h=i[m+1],b=y-h,w=y+h;b<c&&(c=b),w>r&&(r=w),y<f&&(f=y),y>T&&(T=y);let S=i[m+2],P=i[m+3],_=S-P,I=S+P;_<s&&(s=_),I>d&&(d=I),S<l&&(l=S),S>v&&(v=S);let B=i[m+4],E=i[m+5],D=B-E,F=B+E;D<a&&(a=D),F>u&&(u=F),B<p&&(p=B),B>A&&(A=B)}n[0]=c,n[1]=s,n[2]=a,n[3]=r,n[4]=d,n[5]=u,o[0]=f,o[1]=l,o[2]=p,o[3]=T,o[4]=v,o[5]=A}var nt=32,Di=(i,t)=>i.candidate-t.candidate,at=new Array(nt).fill().map(()=>({count:0,bounds:new Float32Array(6),rightCacheBounds:new Float32Array(6),leftCacheBounds:new Float32Array(6),candidate:0})),ae=new Float32Array(6);function kn(i,t,e,n,o,c){let s=-1,a=0;if(c===0)s=Fe(t),s!==-1&&(a=(t[s]+t[s+3])/2);else if(c===1)s=Fe(i),s!==-1&&(a=Ni(e,n,o,s));else if(c===2){let r=At(i),d=1.25*o,u=e.offset||0,f=(n-u)*6,l=(n+o-u)*6;for(let p=0;p<3;p++){let T=t[p],g=(t[p+3]-T)/nt;if(o<nt/4){let m=[...at];m.length=o;let x=0;for(let h=f;h<l;h+=6,x++){let b=m[x];b.candidate=e[h+2*p],b.count=0;let{bounds:w,leftCacheBounds:S,rightCacheBounds:P}=b;for(let _=0;_<3;_++)P[_]=1/0,P[_+3]=-1/0,S[_]=1/0,S[_+3]=-1/0,w[_]=1/0,w[_+3]=-1/0;Ot(h,e,w)}m.sort(Di);let y=o;for(let h=0;h<y;h++){let b=m[h];for(;h+1<y&&m[h+1].candidate===b.candidate;)m.splice(h+1,1),y--}for(let h=f;h<l;h+=6){let b=e[h+2*p];for(let w=0;w<y;w++){let S=m[w];b>=S.candidate?Ot(h,e,S.rightCacheBounds):(Ot(h,e,S.leftCacheBounds),S.count++)}}for(let h=0;h<y;h++){let b=m[h],w=b.count,S=o-b.count,P=b.leftCacheBounds,_=b.rightCacheBounds,I=0;w!==0&&(I=At(P)/r);let B=0;S!==0&&(B=At(_)/r);let E=1+1.25*(I*w+B*S);E<d&&(s=p,d=E,a=b.candidate)}}else{for(let y=0;y<nt;y++){let h=at[y];h.count=0,h.candidate=T+g+y*g;let b=h.bounds;for(let w=0;w<3;w++)b[w]=1/0,b[w+3]=-1/0}for(let y=f;y<l;y+=6){let w=~~((e[y+2*p]-T)/g);w>=nt&&(w=nt-1);let S=at[w];S.count++,Ot(y,e,S.bounds)}let m=at[nt-1];Me(m.bounds,m.rightCacheBounds);for(let y=nt-2;y>=0;y--){let h=at[y],b=at[y+1];Re(h.bounds,b.rightCacheBounds,h.rightCacheBounds)}let x=0;for(let y=0;y<nt-1;y++){let h=at[y],b=h.count,w=h.bounds,P=at[y+1].rightCacheBounds;b!==0&&(x===0?Me(w,ae):Re(w,ae,ae)),x+=b;let _=0,I=0;x!==0&&(_=At(ae)/r);let B=o-x;B!==0&&(I=At(P)/r);let E=1+1.25*(_*x+I*B);E<d&&(s=p,d=E,a=h.candidate)}}}}else console.warn(`BVH: Invalid build strategy value ${c} used.`);return{axis:s,pos:a}}function Ni(i,t,e,n){let o=0,c=i.offset;for(let s=t,a=t+e;s<a;s++)o+=i[(s-c)*6+n*2];return o/e}var St=class{constructor(){this.boundingData=new Float32Array(6)}};function qn(i,t,e,n,o,c){let s=n,a=n+o-1,r=c.pos,d=c.axis*2,u=e.offset||0;for(;;){for(;s<=a&&e[(s-u)*6+d]<r;)s++;for(;s<=a&&e[(a-u)*6+d]>=r;)a--;if(s<a){for(let f=0;f<t;f++){let l=i[s*t+f];i[s*t+f]=i[a*t+f],i[a*t+f]=l}for(let f=0;f<6;f++){let l=s-u,p=a-u,T=e[l*6+f];e[l*6+f]=e[p*6+f],e[p*6+f]=T}s++,a--}else return s}}var Gn,le,Ge,Xn,Fi=Math.pow(2,32);function fe(i){return"count"in i?1:1+fe(i.left)+fe(i.right)}function Yn(i,t,e){return Gn=new Float32Array(e),le=new Uint32Array(e),Ge=new Uint16Array(e),Xn=new Uint8Array(e),Xe(i,t)}function Xe(i,t){let e=i/4,n=i/2,o="count"in t,c=t.boundingData;for(let s=0;s<6;s++)Gn[e+s]=c[s];if(o)return t.buffer?(Xn.set(new Uint8Array(t.buffer),i),i+t.buffer.byteLength):(le[e+6]=t.offset,Ge[n+14]=t.count,Ge[n+15]=65535,i+32);{let{left:s,right:a,splitAxis:r}=t,d=i+32,u=Xe(d,s),f=i/32,p=u/32-f;if(p>Fi)throw new Error("MeshBVH: Cannot store relative child node offset greater than 32 bits.");return le[e+6]=p,le[e+7]=r,Xe(u,a)}}function Mi(i,t,e,n,o,c){let{maxDepth:s,verbose:a,maxLeafSize:r,strategy:d,onProgress:u}=o,f=i.primitiveBuffer,l=i.primitiveBufferStride,p=new Float32Array(6),T=!1,v=new St;return ce(t,e,n,v.boundingData,p),g(v,e,n,p),v;function A(m){u&&u((m-c.offset)/c.count)}function g(m,x,y,h=null,b=0){if(!T&&b>=s&&(T=!0,a&&console.warn(`BVH: Max depth of ${s} reached when generating BVH. Consider increasing maxDepth.`)),y<=r||b>=s)return A(x+y),m.offset=x,m.count=y,m;let w=kn(m.boundingData,h,t,x,y,d);if(w.axis===-1)return A(x+y),m.offset=x,m.count=y,m;let S=qn(f,l,t,x,y,w);if(S===x||S===x+y)A(x+y),m.offset=x,m.count=y;else{m.splitAxis=w.axis;let P=new St,_=x,I=S-x;m.left=P,ce(t,_,I,P.boundingData,p),g(P,_,I,p,b+1);let B=new St,E=S,D=y-I;m.right=B,ce(t,E,D,B.boundingData,p),g(B,E,D,p,b+1)}return m}}function Kn(i,t){let e=t.useSharedArrayBuffer?SharedArrayBuffer:ArrayBuffer,n=i.getRootRanges(t.range),o=n[0],c=n[n.length-1],s={offset:o.offset,count:c.offset+c.count-o.offset},a=new Float32Array(6*s.count);a.offset=s.offset,i.computePrimitiveBounds(s.offset,s.count,a),i._roots=n.map(r=>{let d=Mi(i,a,r.offset,r.count,t,s),u=fe(d),f=new e(32*u);return Yn(0,d,f),f})}var lt,It,Pt=[],ue=new st(()=>new Y);function Zn(i,t,e,n,o,c){lt=ue.getPrimitive(),It=ue.getPrimitive(),Pt.push(lt,It),R.setBuffer(i._roots[t]);let s=Ye(0,i.geometry,e,n,o,c);R.clearBuffer(),ue.releasePrimitive(lt),ue.releasePrimitive(It),Pt.pop(),Pt.pop();let a=Pt.length;return a>0&&(It=Pt[a-1],lt=Pt[a-2]),s}function Ye(i,t,e,n,o=null,c=0,s=0){let{float32Array:a,uint16Array:r,uint32Array:d}=R,u=i*2;if(M(u,r)){let l=L(i,d),p=z(u,r);return V(i,a,lt),n(l,p,!1,s,c+i/8,lt)}else{let _=function(B){let{uint16Array:E,uint32Array:D}=R,F=B*2;for(;!M(F,E);)B=C(B),F=B*2;return L(B,D)},I=function(B){let{uint16Array:E,uint32Array:D}=R,F=B*2;for(;!M(F,E);)B=O(B,D),F=B*2;return L(B,D)+z(F,E)},l=C(i),p=O(i,d),T=l,v=p,A,g,m,x;if(o&&(m=lt,x=It,V(T,a,m),V(v,a,x),A=o(m),g=o(x),g<A)){T=p,v=l;let B=A;A=g,g=B,m=x}m||(m=lt,V(T,a,m));let y=M(T*2,r),h=e(m,y,A,s+1,c+T/8),b;if(h===2){let B=_(T),D=I(T)-B;b=n(B,D,!0,s+1,c+T/8,m)}else b=h&&Ye(T,t,e,n,o,c,s+1);if(b)return!0;x=It,V(v,a,x);let w=M(v*2,r),S=e(x,w,g,s+1,c+v/8),P;if(S===2){let B=_(v),D=I(v)-B;P=n(B,D,!0,s+1,c+v/8,x)}else P=S&&Ye(v,t,e,n,o,c,s+1);return!!P}}var qt=new R.constructor,pe=new R.constructor,ft=new st(()=>new Y),Et=new Y,Dt=new Y,Ke=new Y,Ze=new Y,We=!1;function Wn(i,t,e,n){if(We)throw new Error("MeshBVH: Recursive calls to bvhcast not supported.");We=!0;let o=i._roots,c=t._roots,s,a=0,r=0,d=new K().copy(e).invert();for(let u=0,f=o.length;u<f;u++){qt.setBuffer(o[u]),r=0;let l=ft.getPrimitive();V(0,qt.float32Array,l),l.applyMatrix4(d);for(let p=0,T=c.length;p<T&&(pe.setBuffer(c[p]),s=tt(0,0,e,d,n,a,r,0,0,l),pe.clearBuffer(),r+=c[p].byteLength/32,!s);p++);if(ft.releasePrimitive(l),qt.clearBuffer(),a+=o[u].byteLength/32,s)break}return We=!1,s}function tt(i,t,e,n,o,c=0,s=0,a=0,r=0,d=null,u=!1){let f,l;u?(f=pe,l=qt):(f=qt,l=pe);let p=f.float32Array,T=f.uint32Array,v=f.uint16Array,A=l.float32Array,g=l.uint32Array,m=l.uint16Array,x=i*2,y=t*2,h=M(x,v),b=M(y,m),w=!1;if(b&&h)u?w=o(L(t,g),z(t*2,m),L(i,T),z(i*2,v),r,s+t/8,a,c+i/8):w=o(L(i,T),z(i*2,v),L(t,g),z(t*2,m),a,c+i/8,r,s+t/8);else if(b){let S=ft.getPrimitive();V(t,A,S),S.applyMatrix4(e);let P=C(i),_=O(i,T);V(P,p,Et),V(_,p,Dt);let I=S.intersectsBox(Et),B=S.intersectsBox(Dt);w=I&&tt(t,P,n,e,o,s,c,r,a+1,S,!u)||B&&tt(t,_,n,e,o,s,c,r,a+1,S,!u),ft.releasePrimitive(S)}else{let S=C(t),P=O(t,g);V(S,A,Ke),V(P,A,Ze);let _=d.intersectsBox(Ke),I=d.intersectsBox(Ze);if(_&&I)w=tt(i,S,e,n,o,c,s,a,r+1,d,u)||tt(i,P,e,n,o,c,s,a,r+1,d,u);else if(_)if(h)w=tt(i,S,e,n,o,c,s,a,r+1,d,u);else{let B=ft.getPrimitive();B.copy(Ke).applyMatrix4(e);let E=C(i),D=O(i,T);V(E,p,Et),V(D,p,Dt);let F=B.intersectsBox(Et),k=B.intersectsBox(Dt);w=F&&tt(S,E,n,e,o,s,c,r,a+1,B,!u)||k&&tt(S,D,n,e,o,s,c,r,a+1,B,!u),ft.releasePrimitive(B)}else if(I)if(h)w=tt(i,P,e,n,o,c,s,a,r+1,d,u);else{let B=ft.getPrimitive();B.copy(Ze).applyMatrix4(e);let E=C(i),D=O(i,T);V(E,p,Et),V(D,p,Dt);let F=B.intersectsBox(Et),k=B.intersectsBox(Dt);w=F&&tt(P,E,n,e,o,s,c,r,a+1,B,!u)||k&&tt(P,D,n,e,o,s,c,r,a+1,B,!u),ft.releasePrimitive(B)}}return w}var $n=new Y,Nt=new Float32Array(6),de=class{constructor(){this._roots=null,this.primitiveBuffer=null,this.primitiveBufferStride=null}init(t){t={...Wt,...t},Kn(this,t)}getRootRanges(){throw new Error("BVH: getRootRanges() not implemented")}writePrimitiveBounds(){throw new Error("BVH: writePrimitiveBounds() not implemented")}writePrimitiveRangeBounds(t,e,n,o){let c=1/0,s=1/0,a=1/0,r=-1/0,d=-1/0,u=-1/0;for(let f=t,l=t+e;f<l;f++){this.writePrimitiveBounds(f,Nt,0);let[p,T,v,A,g,m]=Nt;p<c&&(c=p),A>r&&(r=A),T<s&&(s=T),g>d&&(d=g),v<a&&(a=v),m>u&&(u=m)}return n[o+0]=c,n[o+1]=s,n[o+2]=a,n[o+3]=r,n[o+4]=d,n[o+5]=u,n}computePrimitiveBounds(t,e,n){let o=n.offset||0;for(let c=t,s=t+e;c<s;c++){this.writePrimitiveBounds(c,Nt,0);let[a,r,d,u,f,l]=Nt,p=(a+u)/2,T=(r+f)/2,v=(d+l)/2,A=(u-a)/2,g=(f-r)/2,m=(l-d)/2,x=(c-o)*6;n[x+0]=p,n[x+1]=A+(Math.abs(p)+A)*gt,n[x+2]=T,n[x+3]=g+(Math.abs(T)+g)*gt,n[x+4]=v,n[x+5]=m+(Math.abs(v)+m)*gt}return n}shiftPrimitiveOffsets(t){let e=this._indirectBuffer;if(e)for(let n=0,o=e.length;n<o;n++)e[n]+=t;else{let n=this._roots;for(let o=0;o<n.length;o++){let c=n[o],s=new Uint32Array(c),a=new Uint16Array(c),r=c.byteLength/32;for(let d=0;d<r;d++){let u=8*d,f=2*u;M(f,a)&&(s[u+6]+=t)}}}}traverse(t,e=0){let n=this._roots[e],o=new Uint32Array(n),c=new Uint16Array(n);s(0);function s(a,r=0){let d=a*2,u=M(d,c);if(u){let f=o[a+6],l=c[d+14];t(r,u,new Float32Array(n,a*4,6),f,l)}else{let f=C(a),l=O(a,o),p=rt(a,o);t(r,u,new Float32Array(n,a*4,6),p)||(s(f,r+1),s(l,r+1))}}}refit(){let t=this._roots;for(let e=0,n=t.length;e<n;e++){let o=t[e],c=new Uint32Array(o),s=new Uint16Array(o),a=new Float32Array(o),r=o.byteLength/32;for(let d=r-1;d>=0;d--){let u=d*8,f=u*2;if(M(f,s)){let p=L(u,c),T=z(f,s);this.writePrimitiveRangeBounds(p,T,Nt,0),a.set(Nt,u)}else{let p=C(u),T=O(u,c);for(let v=0;v<3;v++){let A=a[p+v],g=a[p+v+3],m=a[T+v],x=a[T+v+3];a[u+v]=A<m?A:m,a[u+v+3]=g>x?g:x}}}}}getBoundingBox(t){return t.makeEmpty(),this._roots.forEach(n=>{V(0,new Float32Array(n),$n),t.union($n)}),t}shapecast(t){let{boundsTraverseOrder:e,intersectsBounds:n,intersectsRange:o,intersectsPrimitive:c,scratchPrimitive:s,iterate:a}=t;if(o&&c){let f=o;o=(l,p,T,v,A)=>f(l,p,T,v,A)?!0:a(l,p,this,c,T,v,s)}else o||(c?o=(f,l,p,T)=>a(f,l,this,c,p,T,s):o=(f,l,p)=>p);let r=!1,d=0,u=this._roots;for(let f=0,l=u.length;f<l;f++){let p=u[f];if(r=Zn(this,f,n,o,e,d),r)break;d+=p.byteLength/32}return r}bvhcast(t,e,n){let{intersectsRanges:o}=n;return Wn(this,t,e,o)}};function Li(i,t){let e=i[i.length-1],n=e.offset+e.count>2**16,o=i.reduce((d,u)=>d+u.count,0),c=n?4:2,s=t?new SharedArrayBuffer(o*c):new ArrayBuffer(o*c),a=n?new Uint32Array(s):new Uint16Array(s),r=0;for(let d=0;d<i.length;d++){let{offset:u,count:f}=i[d];for(let l=0;l<f;l++)a[r+l]=u+l;r+=f}return a}var me=class extends de{get indirect(){return!!this._indirectBuffer}get primitiveStride(){return null}get primitiveBufferStride(){return this.indirect?1:this.primitiveStride}set primitiveBufferStride(t){}get primitiveBuffer(){return this.indirect?this._indirectBuffer:this.geometry.index.array}set primitiveBuffer(t){}constructor(t,e={}){if(t.isBufferGeometry){if(t.index&&t.index.isInterleavedBufferAttribute)throw new Error("BVH: InterleavedBufferAttribute is not supported for the index attribute.")}else throw new Error("BVH: Only BufferGeometries are supported.");if(e.useSharedArrayBuffer&&!Vn())throw new Error("BVH: SharedArrayBuffer is not available.");super(),this.geometry=t,this.resolvePrimitiveIndex=e.indirect?n=>this._indirectBuffer[n]:n=>n,this.primitiveBuffer=null,this.primitiveBufferStride=null,this._indirectBuffer=null,e={...Wt,...e},e[Mt]||this.init(e)}init(t){let{geometry:e,primitiveStride:n}=this;if(t.indirect){let o=Ce(e,t.range,n),c=Li(o,t.useSharedArrayBuffer);this._indirectBuffer=c}else Dn(e,t);super.init(t),!e.boundingBox&&t.setBoundingBox&&(e.boundingBox=this.getBoundingBox(new Y))}getRootRanges(t){return this.indirect?[{offset:0,count:this._indirectBuffer.length}]:Ce(this.geometry,t,this.primitiveStride)}raycastObject3D(){throw new Error("BVH: raycastObject3D() not implemented")}};var xe=new H,ye=new un,Jn=new N,Qn=new K,jn=new N,$e=["getX","getY","getZ"],ti=class i extends me{static serialize(t,e={}){e={cloneBuffers:!0,...e};let n=t.geometry,o=t._roots,c=t._indirectBuffer,s=n.getIndex(),a={version:1,roots:null,index:null,indirectBuffer:null};return e.cloneBuffers?(a.roots=o.map(r=>r.slice()),a.index=s?s.array.slice():null,a.indirectBuffer=c?c.slice():null):(a.roots=o,a.index=s?s.array:null,a.indirectBuffer=c),a}static deserialize(t,e,n={}){n={setIndex:!0,indirect:!!t.indirectBuffer,...n};let{index:o,roots:c,indirectBuffer:s}=t;t.version||(console.warn("MeshBVH.deserialize: Serialization format has been changed and will be fixed up. It is recommended to regenerate any stored serialized data."),r(c));let a=new i(e,{...n,[Mt]:!0});if(a._roots=c,a._indirectBuffer=s||null,n.setIndex){let d=e.getIndex();if(d===null){let u=new Tt(t.index,1,!1);e.setIndex(u)}else d.array!==o&&(d.array.set(o),d.needsUpdate=!0)}return a;function r(d){for(let u=0;u<d.length;u++){let f=d[u],l=new Uint32Array(f),p=new Uint16Array(f);for(let T=0,v=f.byteLength/32;T<v;T++){let A=8*T,g=2*A;M(g,p)||(l[A+6]=l[A+6]/8-T)}}}}get primitiveStride(){return 3}get resolveTriangleIndex(){return this.resolvePrimitiveIndex}constructor(t,e={}){e.maxLeafTris&&(console.warn('MeshBVH: "maxLeafTris" option has been deprecated. Use maxLeafSize, instead.'),e={...e,maxLeafSize:e.maxLeafTris}),super(t,e)}shiftTriangleOffsets(t){return super.shiftPrimitiveOffsets(t)}writePrimitiveBounds(t,e,n){let o=this.geometry,c=this._indirectBuffer,s=o.attributes.position,a=o.index?o.index.array:null,d=(c?c[t]:t)*3,u=d+0,f=d+1,l=d+2;a&&(u=a[u],f=a[f],l=a[l]);for(let p=0;p<3;p++){let T=s[$e[p]](u),v=s[$e[p]](f),A=s[$e[p]](l),g=T;v<g&&(g=v),A<g&&(g=A);let m=T;v>m&&(m=v),A>m&&(m=A),e[n+p]=g,e[n+p+3]=m}return e}computePrimitiveBounds(t,e,n){let o=this.geometry,c=this._indirectBuffer,s=o.attributes.position,a=o.index?o.index.array:null,r=s.normalized;if(t<0||e+t-n.offset>n.length/6)throw new Error("MeshBVH: compute triangle bounds range is invalid.");let d=s.array,u=s.offset||0,f=3;s.isInterleavedBufferAttribute&&(f=s.data.stride);let l=["getX","getY","getZ"],p=n.offset;for(let T=t,v=t+e;T<v;T++){let g=(c?c[T]:T)*3,m=(T-p)*6,x=g+0,y=g+1,h=g+2;a&&(x=a[x],y=a[y],h=a[h]),r||(x=x*f+u,y=y*f+u,h=h*f+u);for(let b=0;b<3;b++){let w,S,P;r?(w=s[l[b]](x),S=s[l[b]](y),P=s[l[b]](h)):(w=d[x+b],S=d[y+b],P=d[h+b]);let _=w;S<_&&(_=S),P<_&&(_=P);let I=w;S>I&&(I=S),P>I&&(I=P);let B=(I-_)/2,E=b*2;n[m+E+0]=_+B,n[m+E+1]=B+(Math.abs(_)+B)*gt}}return n}raycastObject3D(t,e,n=[]){let{material:o}=t;if(o===void 0)return;Qn.copy(t.matrixWorld).invert(),ye.copy(e.ray).applyMatrix4(Qn),jn.setFromMatrixScale(t.matrixWorld),Jn.copy(ye.direction).multiply(jn);let c=Jn.length(),s=e.near/c,a=e.far/c;if(e.firstHitOnly===!0){let r=this.raycastFirst(ye,o,s,a);r=qe(r,t,e),r&&n.push(r)}else{let r=this.raycast(ye,o,s,a);for(let d=0,u=r.length;d<u;d++){let f=qe(r[d],t,e);f&&n.push(f)}}return n}refit(t=null){return(this.indirect?Rn:Bn)(this,t)}raycast(t,e=Be,n=0,o=1/0){let c=this._roots,s=[],a=this.indirect?Ln:In;for(let r=0,d=c.length;r<d;r++)a(this,r,e,t,s,n,o);return s}raycastFirst(t,e=Be,n=0,o=1/0){let c=this._roots,s=null,a=this.indirect?Cn:En;for(let r=0,d=c.length;r<d;r++){let u=a(this,r,e,t,n,o);u!=null&&(s==null||u.distance<s.distance)&&(s=u)}return s}intersectsGeometry(t,e){let n=!1,o=this._roots,c=this.indirect?zn:Fn;for(let s=0,a=o.length;s<a&&(n=c(this,s,t,e),!n);s++);return n}shapecast(t){let e=Z.getPrimitive(),n=super.shapecast({...t,intersectsPrimitive:t.intersectsTriangle,scratchPrimitive:e,iterate:this.indirect?Pn:wn});return Z.releasePrimitive(e),n}bvhcast(t,e,n){let{intersectsRanges:o,intersectsTriangles:c}=n,s=Z.getPrimitive(),a=this.geometry.index,r=this.geometry.attributes.position,d=this.indirect?T=>{let v=this.resolveTriangleIndex(T);U(s,v*3,a,r)}:T=>{U(s,T*3,a,r)},u=Z.getPrimitive(),f=t.geometry.index,l=t.geometry.attributes.position,p=t.indirect?T=>{let v=t.resolveTriangleIndex(T);U(u,v*3,f,l)}:T=>{U(u,T*3,f,l)};if(c){if(!(t instanceof i))throw new Error('MeshBVH: "intersectsTriangles" callback can only be used with another MeshBVH.');let T=(v,A,g,m,x,y,h,b)=>{for(let w=g,S=g+m;w<S;w++){p(w),u.a.applyMatrix4(e),u.b.applyMatrix4(e),u.c.applyMatrix4(e),u.needsUpdate=!0;for(let P=v,_=v+A;P<_;P++)if(d(P),s.needsUpdate=!0,c(s,u,P,w,x,y,h,b))return!0}return!1};if(o){let v=o;o=function(A,g,m,x,y,h,b,w){return v(A,g,m,x,y,h,b,w)?!0:T(A,g,m,x,y,h,b,w)}}else o=T}return super.bvhcast(t,e,{intersectsRanges:o})}intersectsBox(t,e){return xe.set(t.min,t.max,e),xe.needsUpdate=!0,this.shapecast({intersectsBounds:n=>xe.intersectsBox(n),intersectsTriangle:n=>xe.intersectsTriangle(n)})}intersectsSphere(t){return this.shapecast({intersectsBounds:e=>t.intersectsBox(e),intersectsTriangle:e=>e.intersectsSphere(t)})}closestPointToGeometry(t,e,n={},o={},c=0,s=1/0){return(this.indirect?Un:Mn)(this,t,e,n,o,c,s)}closestPointToPoint(t,e={},n=0,o=1/0){return mn(this,t,e,n,o)}};function Ci(i){switch(i){case 1:return"R";case 2:return"RG";case 3:return"RGBA";case 4:return"RGBA"}throw new Error}function Oi(i){switch(i){case 1:return an;case 2:return fn;case 3:return ht;case 4:return ht}}function ei(i){switch(i){case 1:return ln;case 2:return Yt;case 3:return Kt;case 4:return Kt}}var he=class extends Ft{constructor(){super(),this.minFilter=it,this.magFilter=it,this.generateMipmaps=!1,this.overrideItemSize=null,this._forcedType=null}updateFrom(t){let e=this.overrideItemSize,n=t.itemSize,o=t.count;if(e!==null){if(n*o%e!==0)throw new Error("VertexAttributeTexture: overrideItemSize must divide evenly into buffer length.");t.itemSize=e,t.count=o*n/e}let c=t.itemSize,s=t.count,a=t.normalized,r=t.array.constructor,d=r.BYTES_PER_ELEMENT,u=this._forcedType,f=c;if(u===null)switch(r){case Float32Array:u=pt;break;case Uint8Array:case Uint16Array:case Uint32Array:u=ut;break;case Int8Array:case Int16Array:case Int32Array:u=Xt;break}let l,p,T,v,A=Ci(c);switch(u){case pt:T=1,p=Oi(c),a&&d===1?(v=r,A+="8",r===Uint8Array?l=_e:(l=Se,A+="_SNORM")):(v=Float32Array,A+="32F",l=pt);break;case Xt:A+=d*8+"I",T=a?Math.pow(2,r.BYTES_PER_ELEMENT*8-1):1,p=ei(c),d===1?(v=Int8Array,l=Se):d===2?(v=Int16Array,l=rn):(v=Int32Array,l=Xt);break;case ut:A+=d*8+"UI",T=a?Math.pow(2,r.BYTES_PER_ELEMENT*8-1):1,p=ei(c),d===1?(v=Uint8Array,l=_e):d===2?(v=Uint16Array,l=cn):(v=Uint32Array,l=ut);break}f===3&&(p===ht||p===Kt)&&(f=4);let g=Math.ceil(Math.sqrt(s))||1,m=f*g*g,x=new v(m),y=t.normalized;t.normalized=!1;for(let h=0;h<s;h++){let b=f*h;x[b]=t.getX(h)/T,c>=2&&(x[b+1]=t.getY(h)/T),c>=3&&(x[b+2]=t.getZ(h)/T,f===4&&(x[b+3]=1)),c>=4&&(x[b+3]=t.getW(h)/T)}t.normalized=y,this.internalFormat=A,this.format=p,this.type=l,this.image.width=g,this.image.height=g,this.image.data=x,this.needsUpdate=!0,this.dispose(),t.itemSize=n,t.count=o}},Te=class extends he{constructor(){super(),this._forcedType=ut}};var ge=class extends he{constructor(){super(),this._forcedType=pt}};var ni=class{constructor(){this.index=new Te,this.position=new ge,this.bvhBounds=new Ft,this.bvhContents=new Ft,this._cachedIndexAttr=null,this.index.overrideItemSize=3}updateFrom(t){let{geometry:e}=t;if(Ui(t,this.bvhBounds,this.bvhContents),this.position.updateFrom(e.attributes.position),t.indirect){let n=t._indirectBuffer;if(this._cachedIndexAttr===null||this._cachedIndexAttr.count!==n.length)if(e.index)this._cachedIndexAttr=e.index.clone();else{let o=Le(zt(e));this._cachedIndexAttr=new Tt(o,1,!1)}zi(e,n,this._cachedIndexAttr),this.index.updateFrom(this._cachedIndexAttr)}else this.index.updateFrom(e.index)}dispose(){let{index:t,position:e,bvhBounds:n,bvhContents:o}=this;t&&t.dispose(),e&&e.dispose(),n&&n.dispose(),o&&o.dispose()}};function zi(i,t,e){let n=e.array,o=i.index?i.index.array:null;for(let c=0,s=t.length;c<s;c++){let a=3*c,r=3*t[c];for(let d=0;d<3;d++)n[a+d]=o?o[r+d]:r+d}}function Ui(i,t,e){let n=i._roots;if(n.length!==1)throw new Error("MeshBVHUniformStruct: Multi-root BVHs not supported.");let o=n[0],c=new Uint16Array(o),s=new Uint32Array(o),a=new Float32Array(o),r=o.byteLength/32,d=2*Math.ceil(Math.sqrt(r/2)),u=new Float32Array(4*d*d),f=Math.ceil(Math.sqrt(r)),l=new Uint32Array(2*f*f);for(let p=0;p<r;p++){let T=p*32/4,v=T*2,A=T;for(let g=0;g<3;g++)u[8*p+0+g]=a[A+0+g],u[8*p+4+g]=a[A+3+g];if(M(v,c)){let g=z(v,c),m=L(T,s),x=-65536|g;l[p*2+0]=x,l[p*2+1]=m}else{let g=s[T+6],m=rt(T,s);l[p*2+0]=m,l[p*2+1]=g}}t.image.data=u,t.image.width=d,t.image.height=d,t.format=ht,t.type=pt,t.internalFormat="RGBA32F",t.minFilter=it,t.magFilter=it,t.generateMipmaps=!1,t.needsUpdate=!0,t.dispose(),e.image.data=l,e.image.width=f,e.image.height=f,e.format=Yt,e.type=ut,e.internalFormat="RG32UI",e.minFilter=it,e.magFilter=it,e.generateMipmaps=!1,e.needsUpdate=!0,e.dispose()}var je={};ui(je,{bvh_distance_functions:()=>ii,bvh_ray_functions:()=>Qe,bvh_struct_definitions:()=>oi,common_functions:()=>Je});var Je=`

// A stack of uint32 indices can can store the indices for
// a perfectly balanced tree with a depth up to 31. Lower stack
// depth gets higher performance.
//
// However not all trees are balanced. Best value to set this to
// is the trees max depth.
#ifndef BVH_STACK_DEPTH
#define BVH_STACK_DEPTH 60
#endif

#ifndef INFINITY
#define INFINITY 1e20
#endif

// Utilities
uvec4 uTexelFetch1D( usampler2D tex, uint index ) {

	uint width = uint( textureSize( tex, 0 ).x );
	uvec2 uv;
	uv.x = index % width;
	uv.y = index / width;

	return texelFetch( tex, ivec2( uv ), 0 );

}

ivec4 iTexelFetch1D( isampler2D tex, uint index ) {

	uint width = uint( textureSize( tex, 0 ).x );
	uvec2 uv;
	uv.x = index % width;
	uv.y = index / width;

	return texelFetch( tex, ivec2( uv ), 0 );

}

vec4 texelFetch1D( sampler2D tex, uint index ) {

	uint width = uint( textureSize( tex, 0 ).x );
	uvec2 uv;
	uv.x = index % width;
	uv.y = index / width;

	return texelFetch( tex, ivec2( uv ), 0 );

}

vec4 textureSampleBarycoord( sampler2D tex, vec3 barycoord, uvec3 faceIndices ) {

	return
		barycoord.x * texelFetch1D( tex, faceIndices.x ) +
		barycoord.y * texelFetch1D( tex, faceIndices.y ) +
		barycoord.z * texelFetch1D( tex, faceIndices.z );

}

void ndcToCameraRay(
	vec2 coord, mat4 cameraWorld, mat4 invProjectionMatrix,
	out vec3 rayOrigin, out vec3 rayDirection
) {

	// get camera look direction and near plane for camera clipping
	vec4 lookDirection = cameraWorld * vec4( 0.0, 0.0, - 1.0, 0.0 );
	vec4 nearVector = invProjectionMatrix * vec4( 0.0, 0.0, - 1.0, 1.0 );
	float near = abs( nearVector.z / nearVector.w );

	// get the camera direction and position from camera matrices
	vec4 origin = cameraWorld * vec4( 0.0, 0.0, 0.0, 1.0 );
	vec4 direction = invProjectionMatrix * vec4( coord, 0.5, 1.0 );
	direction /= direction.w;
	direction = cameraWorld * direction - origin;

	// slide the origin along the ray until it sits at the near clip plane position
	origin.xyz += direction.xyz * near / dot( direction, lookDirection );

	rayOrigin = origin.xyz;
	rayDirection = direction.xyz;

}
`;var ii=`

float dot2( vec3 v ) {

	return dot( v, v );

}

// https://www.shadertoy.com/view/ttfGWl
vec3 closestPointToTriangle( vec3 p, vec3 v0, vec3 v1, vec3 v2, out vec3 barycoord ) {

    vec3 v10 = v1 - v0;
    vec3 v21 = v2 - v1;
    vec3 v02 = v0 - v2;

	vec3 p0 = p - v0;
	vec3 p1 = p - v1;
	vec3 p2 = p - v2;

    vec3 nor = cross( v10, v02 );

    // method 2, in barycentric space
    vec3  q = cross( nor, p0 );
    float d = 1.0 / dot2( nor );
    float u = d * dot( q, v02 );
    float v = d * dot( q, v10 );
    float w = 1.0 - u - v;

	if( u < 0.0 ) {

		w = clamp( dot( p2, v02 ) / dot2( v02 ), 0.0, 1.0 );
		u = 0.0;
		v = 1.0 - w;

	} else if( v < 0.0 ) {

		u = clamp( dot( p0, v10 ) / dot2( v10 ), 0.0, 1.0 );
		v = 0.0;
		w = 1.0 - u;

	} else if( w < 0.0 ) {

		v = clamp( dot( p1, v21 ) / dot2( v21 ), 0.0, 1.0 );
		w = 0.0;
		u = 1.0 - v;

	}

	barycoord = vec3( u, v, w );
    return u * v1 + v * v2 + w * v0;

}

float distanceToTriangles(
	// geometry info and triangle range
	sampler2D positionAttr, usampler2D indexAttr, uint offset, uint count,

	// point and cut off range
	vec3 point, float closestDistanceSquared,

	// outputs
	inout uvec4 faceIndices, inout vec3 faceNormal, inout vec3 barycoord, inout float side, inout vec3 outPoint
) {

	bool found = false;
	vec3 localBarycoord;
	for ( uint i = offset, l = offset + count; i < l; i ++ ) {

		uvec3 indices = uTexelFetch1D( indexAttr, i ).xyz;
		vec3 a = texelFetch1D( positionAttr, indices.x ).rgb;
		vec3 b = texelFetch1D( positionAttr, indices.y ).rgb;
		vec3 c = texelFetch1D( positionAttr, indices.z ).rgb;

		// get the closest point and barycoord
		vec3 closestPoint = closestPointToTriangle( point, a, b, c, localBarycoord );
		vec3 delta = point - closestPoint;
		float sqDist = dot2( delta );
		if ( sqDist < closestDistanceSquared ) {

			// set the output results
			closestDistanceSquared = sqDist;
			faceIndices = uvec4( indices.xyz, i );
			faceNormal = normalize( cross( a - b, b - c ) );
			barycoord = localBarycoord;
			outPoint = closestPoint;
			side = sign( dot( faceNormal, delta ) );

		}

	}

	return closestDistanceSquared;

}

float distanceSqToBounds( vec3 point, vec3 boundsMin, vec3 boundsMax ) {

	vec3 clampedPoint = clamp( point, boundsMin, boundsMax );
	vec3 delta = point - clampedPoint;
	return dot( delta, delta );

}

float distanceSqToBVHNodeBoundsPoint( vec3 point, sampler2D bvhBounds, uint currNodeIndex ) {

	uint cni2 = currNodeIndex * 2u;
	vec3 boundsMin = texelFetch1D( bvhBounds, cni2 ).xyz;
	vec3 boundsMax = texelFetch1D( bvhBounds, cni2 + 1u ).xyz;
	return distanceSqToBounds( point, boundsMin, boundsMax );

}

// use a macro to hide the fact that we need to expand the struct into separate fields
#define	bvhClosestPointToPoint(		bvh,		point, maxDistance, faceIndices, faceNormal, barycoord, side, outPoint	)	_bvhClosestPointToPoint(		bvh.position, bvh.index, bvh.bvhBounds, bvh.bvhContents,		point, maxDistance, faceIndices, faceNormal, barycoord, side, outPoint	)

float _bvhClosestPointToPoint(
	// bvh info
	sampler2D bvh_position, usampler2D bvh_index, sampler2D bvh_bvhBounds, usampler2D bvh_bvhContents,

	// point to check
	vec3 point, float maxDistance,

	// output variables
	inout uvec4 faceIndices, inout vec3 faceNormal, inout vec3 barycoord,
	inout float side, inout vec3 outPoint
 ) {

	// stack needs to be twice as long as the deepest tree we expect because
	// we push both the left and right child onto the stack every traversal
	int pointer = 0;
	uint stack[ BVH_STACK_DEPTH ];
	stack[ 0 ] = 0u;

	float closestDistanceSquared = maxDistance * maxDistance;
	bool found = false;
	while ( pointer > - 1 && pointer < BVH_STACK_DEPTH ) {

		uint currNodeIndex = stack[ pointer ];
		pointer --;

		// check if we intersect the current bounds
		float boundsHitDistance = distanceSqToBVHNodeBoundsPoint( point, bvh_bvhBounds, currNodeIndex );
		if ( boundsHitDistance > closestDistanceSquared ) {

			continue;

		}

		uvec2 boundsInfo = uTexelFetch1D( bvh_bvhContents, currNodeIndex ).xy;
		bool isLeaf = bool( boundsInfo.x & 0xffff0000u );
		if ( isLeaf ) {

			uint count = boundsInfo.x & 0x0000ffffu;
			uint offset = boundsInfo.y;
			closestDistanceSquared = distanceToTriangles(
				bvh_position, bvh_index, offset, count, point, closestDistanceSquared,

				// outputs
				faceIndices, faceNormal, barycoord, side, outPoint
			);

		} else {

			uint leftIndex = currNodeIndex + 1u;
			uint splitAxis = boundsInfo.x & 0x0000ffffu;
			uint rightIndex = currNodeIndex + boundsInfo.y;
			bool leftToRight = distanceSqToBVHNodeBoundsPoint( point, bvh_bvhBounds, leftIndex ) < distanceSqToBVHNodeBoundsPoint( point, bvh_bvhBounds, rightIndex );//rayDirection[ splitAxis ] >= 0.0;
			uint c1 = leftToRight ? leftIndex : rightIndex;
			uint c2 = leftToRight ? rightIndex : leftIndex;

			// set c2 in the stack so we traverse it later. We need to keep track of a pointer in
			// the stack while we traverse. The second pointer added is the one that will be
			// traversed first
			pointer ++;
			stack[ pointer ] = c2;
			pointer ++;
			stack[ pointer ] = c1;

		}

	}

	return sqrt( closestDistanceSquared );

}
`;var Qe=`

#ifndef TRI_INTERSECT_EPSILON
#define TRI_INTERSECT_EPSILON 1e-5
#endif

// Raycasting
bool intersectsBounds( vec3 rayOrigin, vec3 rayDirection, vec3 boundsMin, vec3 boundsMax, out float dist ) {

	// https://www.reddit.com/r/opengl/comments/8ntzz5/fast_glsl_ray_box_intersection/
	// https://tavianator.com/2011/ray_box.html
	vec3 invDir = 1.0 / rayDirection;

	// find intersection distances for each plane
	vec3 tMinPlane = invDir * ( boundsMin - rayOrigin );
	vec3 tMaxPlane = invDir * ( boundsMax - rayOrigin );

	// get the min and max distances from each intersection
	vec3 tMinHit = min( tMaxPlane, tMinPlane );
	vec3 tMaxHit = max( tMaxPlane, tMinPlane );

	// get the furthest hit distance
	vec2 t = max( tMinHit.xx, tMinHit.yz );
	float t0 = max( t.x, t.y );

	// get the minimum hit distance
	t = min( tMaxHit.xx, tMaxHit.yz );
	float t1 = min( t.x, t.y );

	// set distance to 0.0 if the ray starts inside the box
	dist = max( t0, 0.0 );

	return t1 >= dist;

}

bool intersectsTriangle(
	vec3 rayOrigin, vec3 rayDirection, vec3 a, vec3 b, vec3 c,
	out vec3 barycoord, out vec3 norm, out float dist, out float side
) {

	// https://stackoverflow.com/questions/42740765/intersection-between-line-and-triangle-in-3d
	vec3 edge1 = b - a;
	vec3 edge2 = c - a;
	norm = cross( edge1, edge2 );

	float det = - dot( rayDirection, norm );
	float invdet = 1.0 / det;

	vec3 AO = rayOrigin - a;
	vec3 DAO = cross( AO, rayDirection );

	vec4 uvt;
	uvt.x = dot( edge2, DAO ) * invdet;
	uvt.y = - dot( edge1, DAO ) * invdet;
	uvt.z = dot( AO, norm ) * invdet;
	uvt.w = 1.0 - uvt.x - uvt.y;

	// set the hit information
	barycoord = uvt.wxy; // arranged in A, B, C order
	dist = uvt.z;
	side = sign( det );
	norm = side * normalize( norm );

	// add an epsilon to avoid misses between triangles
	uvt += vec4( TRI_INTERSECT_EPSILON );

	return all( greaterThanEqual( uvt, vec4( 0.0 ) ) );

}

bool intersectTriangles(
	// geometry info and triangle range
	sampler2D positionAttr, usampler2D indexAttr, uint offset, uint count,

	// ray
	vec3 rayOrigin, vec3 rayDirection,

	// outputs
	inout float minDistance, inout uvec4 faceIndices, inout vec3 faceNormal, inout vec3 barycoord,
	inout float side, inout float dist
) {

	bool found = false;
	vec3 localBarycoord, localNormal;
	float localDist, localSide;
	for ( uint i = offset, l = offset + count; i < l; i ++ ) {

		uvec3 indices = uTexelFetch1D( indexAttr, i ).xyz;
		vec3 a = texelFetch1D( positionAttr, indices.x ).rgb;
		vec3 b = texelFetch1D( positionAttr, indices.y ).rgb;
		vec3 c = texelFetch1D( positionAttr, indices.z ).rgb;

		if (
			intersectsTriangle( rayOrigin, rayDirection, a, b, c, localBarycoord, localNormal, localDist, localSide )
			&& localDist < minDistance
		) {

			found = true;
			minDistance = localDist;

			faceIndices = uvec4( indices.xyz, i );
			faceNormal = localNormal;

			side = localSide;
			barycoord = localBarycoord;
			dist = localDist;

		}

	}

	return found;

}

bool intersectsBVHNodeBounds( vec3 rayOrigin, vec3 rayDirection, sampler2D bvhBounds, uint currNodeIndex, out float dist ) {

	uint cni2 = currNodeIndex * 2u;
	vec3 boundsMin = texelFetch1D( bvhBounds, cni2 ).xyz;
	vec3 boundsMax = texelFetch1D( bvhBounds, cni2 + 1u ).xyz;
	return intersectsBounds( rayOrigin, rayDirection, boundsMin, boundsMax, dist );

}

// use a macro to hide the fact that we need to expand the struct into separate fields
#define	bvhIntersectFirstHit(		bvh,		rayOrigin, rayDirection, faceIndices, faceNormal, barycoord, side, dist	)	_bvhIntersectFirstHit(		bvh.position, bvh.index, bvh.bvhBounds, bvh.bvhContents,		rayOrigin, rayDirection, faceIndices, faceNormal, barycoord, side, dist	)

bool _bvhIntersectFirstHit(
	// bvh info
	sampler2D bvh_position, usampler2D bvh_index, sampler2D bvh_bvhBounds, usampler2D bvh_bvhContents,

	// ray
	vec3 rayOrigin, vec3 rayDirection,

	// output variables split into separate variables due to output precision
	inout uvec4 faceIndices, inout vec3 faceNormal, inout vec3 barycoord,
	inout float side, inout float dist
) {

	// stack needs to be twice as long as the deepest tree we expect because
	// we push both the left and right child onto the stack every traversal
	int pointer = 0;
	uint stack[ BVH_STACK_DEPTH ];
	stack[ 0 ] = 0u;

	float triangleDistance = INFINITY;
	bool found = false;
	while ( pointer > - 1 && pointer < BVH_STACK_DEPTH ) {

		uint currNodeIndex = stack[ pointer ];
		pointer --;

		// check if we intersect the current bounds
		float boundsHitDistance;
		if (
			! intersectsBVHNodeBounds( rayOrigin, rayDirection, bvh_bvhBounds, currNodeIndex, boundsHitDistance )
			|| boundsHitDistance > triangleDistance
		) {

			continue;

		}

		uvec2 boundsInfo = uTexelFetch1D( bvh_bvhContents, currNodeIndex ).xy;
		bool isLeaf = bool( boundsInfo.x & 0xffff0000u );

		if ( isLeaf ) {

			uint count = boundsInfo.x & 0x0000ffffu;
			uint offset = boundsInfo.y;

			found = intersectTriangles(
				bvh_position, bvh_index, offset, count,
				rayOrigin, rayDirection, triangleDistance,
				faceIndices, faceNormal, barycoord, side, dist
			) || found;

		} else {

			uint leftIndex = currNodeIndex + 1u;
			uint splitAxis = boundsInfo.x & 0x0000ffffu;
			uint rightIndex = currNodeIndex + boundsInfo.y;

			bool leftToRight = rayDirection[ splitAxis ] >= 0.0;
			uint c1 = leftToRight ? leftIndex : rightIndex;
			uint c2 = leftToRight ? rightIndex : leftIndex;

			// set c2 in the stack so we traverse it later. We need to keep track of a pointer in
			// the stack while we traverse. The second pointer added is the one that will be
			// traversed first
			pointer ++;
			stack[ pointer ] = c2;

			pointer ++;
			stack[ pointer ] = c1;

		}

	}

	return found;

}
`;var oi=`
struct BVH {

	usampler2D index;
	sampler2D position;

	sampler2D bvhBounds;
	usampler2D bvhContents;

};
`;var $r=`
	${Je}
	${Qe}
`;export{ti as a,Te as b,ge as c,ni as d,je as e};
