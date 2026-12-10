import { db, config } from 'hatchable';
import { requireCampusStaff } from 'lib/campus-auth.js';
export const access = 'user';
export const methods = ['GET','POST','DELETE'];
const normalEmail=v=>typeof v==='string'?v.trim().toLowerCase().slice(0,254):'';
const validEmail=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
export default async function(req,res){
 const role=await requireCampusStaff(req,res,config,db,true);if(!role)return;
 if(req.method==='GET'){
  const r=await db.query('SELECT id,email,role,created_at FROM campus_roles ORDER BY role,email');
  return res.json({staff:r.rows});
 }
 const email=normalEmail(req.body?.email);
 if(!validEmail(email))return res.status(400).json({error:'Enter a valid email address.'});
 if(req.method==='POST'){
  const nextRole=['staff','admin'].includes(req.body?.role)?req.body.role:'staff';
  await db.query('INSERT INTO campus_roles(email,role,created_by) VALUES($1,$2,$3) ON CONFLICT(email) DO UPDATE SET role=EXCLUDED.role',[email,nextRole,String(req.user.id)]);
  return res.status(201).json({ok:true,email,role:nextRole});
 }
 await db.query('DELETE FROM campus_roles WHERE email=$1',[email]);
 res.json({ok:true,email,removed:true});
}
