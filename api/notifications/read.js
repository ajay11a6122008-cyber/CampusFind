import { db } from 'hatchable';
export const access = 'user';
export const methods = ['POST'];
export default async function(req,res){
 const r=await db.query('UPDATE notifications SET is_read=true WHERE user_id=$1 AND is_read=false RETURNING id',[req.user.id]);
 res.json({ok:true,marked_read:r.rows.length});
}