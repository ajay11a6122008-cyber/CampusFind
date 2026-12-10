import { db } from 'hatchable';
export const access = 'public';
export const methods = ['GET'];
export default async function(req,res){
 const r=await db.query("SELECT report_type, status, count(*)::int AS n FROM items GROUP BY report_type,status");
 const m=await db.query("SELECT count(*)::int AS n FROM matches WHERE status NOT IN ('rejected')");
 const out={lost:0,found:0,matches:m.rows[0]?.n||0,recovered:0};
 for(const x of r.rows){if(x.report_type==='lost')out.lost+=x.n;if(x.report_type==='found')out.found+=x.n;if(x.status==='recovered')out.recovered+=x.n;}
 res.json(out);
}