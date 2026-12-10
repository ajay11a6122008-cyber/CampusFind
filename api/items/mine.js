import { db, storage } from 'hatchable';
export const access = 'user';
export const methods = ['GET'];
export default async function(req,res){const r=await db.query('SELECT id,report_type,item_name,category,location,event_date,status,created_at,is_demo,vision_status,image_key FROM items WHERE user_id=$1 ORDER BY created_at DESC LIMIT 100',[req.user.id]);const items=await Promise.all(r.rows.map(async x=>({...x,image_url:x.image_key?await storage.url(x.image_key):null})));res.json({items});}