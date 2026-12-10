import { db, config } from 'hatchable';
import { campusRole } from 'lib/campus-auth.js';
export const access = 'user';
export const methods = ['GET'];
export default async function(req,res){
 const role=await campusRole(req,config,db);
 res.json({authorised:!!role,role:role||'student',email:req.user.email||null});
}
