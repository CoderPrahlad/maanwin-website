// Only new roles receive defaults. Preserve all existing administrator choices.
const staffRoles={
    admin:[],
    finance_manager:['users.view','records.view','records.review','withdrawals.view','withdrawals.manage','reports.view'],
    support_manager:['users.view','support.manage','announcements.manage'],
    game_manager:['games.manage','providers.manage'],
    sub_admin:['users.view','users.manage','games.manage','announcements.manage','reports.view','audit.view'],
    user_manager:['users.view','users.manage'],
    content_manager:['announcements.manage','bonuses.manage'],
    payment_reviewer:['records.view','records.review'],
    analyst:['reports.view'],
    agent:[],
};
const labels={admin:'Admin',finance_manager:'Finance Manager',support_manager:'Support Manager',game_manager:'Game Manager',agent:'Agent'};

async function insertStaffRoles(db,names){
  for(const name of names){
    const grants=staffRoles[name];
    const [result]=await db.query('INSERT IGNORE INTO admin_roles(name,label) VALUES(?,?)',[name,labels[name] || name.replaceAll('_',' ')]);
    if(result.affectedRows && grants.length){
      await db.query('INSERT INTO admin_permissions(role_id,permission) VALUES ?',[grants.map(g=>[result.insertId,g])]);
    }
  }
}
module.exports={staffRoles,insertStaffRoles};
