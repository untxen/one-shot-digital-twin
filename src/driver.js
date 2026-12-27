// The G2 rolls on the floor behind the stacker. Its two grippers hold the
// vertical sides of the tiller. Only the carriage moves when the load lifts.
export function buildDriver({vehicle,own,cell,library,parts,collider,shadow}){
 const robot=library.omnipicker
 if(!robot)return
 const driver=cell('AGIBOT_G2_OmniPicker',.045,1.415,.040822,vehicle,-Math.PI/2)
 driver.userData.provenance={url:robot.meta.url,license:robot.meta.license,author:robot.meta.author}
 own(driver)
 parts('omnipicker',robot)
 shadow(0,0,-.040822,1.08,.91)
 collider(driver,'kinematic',163.545,'box',[.378,.318,.188],[.004,0,.147])
 own(vehicle)
 return driver
}
