export async function notifyUser(db, emailClient, userId, message, subject = 'Update · Lost & Found Detective') {
  await db.query('INSERT INTO notifications(user_id,message) VALUES($1,$2)', [userId, message]);
  let emailSent=false;
  try {
    const user=(await db.query('SELECT email FROM users WHERE id=$1',[userId])).rows[0];
    if(user?.email){
      const safe=String(message).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      await emailClient.send({to:user.email,subject,text:message,html:'<p>'+safe+'</p><p>Sign in to your Lost &amp; Found Detective dashboard for details.</p>'});
      emailSent=true;
    }
  } catch (_) {}
  return {in_app:true,email_sent:emailSent};
}
