import {test,expect,type APIRequestContext,type Playwright} from '@playwright/test'
import {randomUUID} from 'node:crypto'

async function token(c:APIRequestContext) {
  const csrf=await (await c.get('/api/csrf')).json()
  return {[csrf.header]:csrf.token}
}
async function login(p:Playwright,url:string,name:string,variable:string){
  const c=await p.request.newContext({baseURL:url})
  const r=await c.post('/api/login',{headers:await token(c),form:{username:name,password:process.env[variable]!}})
  expect(r.status()).toBe(204)
  return c
}
async function send(c:APIRequestContext,path:string,data:unknown){
  return c.post(path,{headers:await token(c),data})
}
test('Hồ sơ, tư liệu và quyền theo dõi qua API thực',async({playwright,baseURL})=>{
 const reporter=await login(playwright,baseURL!,'nguoidan','REPORTER_PASSWORD')
 const officer=await login(playwright,baseURL!,'canbo','OFFICER_PASSWORD')
 const family=await login(playwright,baseURL!,'thannhan','FAMILY_PASSWORD')
 const other=await login(playwright,baseURL!,'giadinh2','SECOND_FAMILY_PASSWORD')
 try{
  const key=randomUUID()
  const input={title:'Hồ sơ minh họa · Lời kể của đồng đội',source:'Nguồn mô phỏng riêng',story:'Tư liệu giả lập dành cho kiểm thử.',location:'Địa bàn mô phỏng A'}
  const headers={...await token(reporter),'Idempotency-Key':key}
  const submit=await reporter.post('/api/ho-so',{headers,data:input})
  expect(submit.status()).toBe(201)
  const {id,code}=await submit.json()
  expect((await reporter.post('/api/ho-so',{headers,data:input})).status()).toBe(200)
  expect((await reporter.post('/api/ho-so',{headers,data:{...input,title:'Nội dung khác'}})).status()).toBe(409)
  const path='/api/ho-so/'+id, detail=path+'/tien-do'
  expect((await family.get(detail)).status()).toBe(404)
  expect((await send(family,'/api/theo-doi',{code,reason:'Đại diện gia đình mô phỏng'})).status()).toBe(202)
  const grant='/api/theo-doi/'+id+'/thannhan'
  expect((await send(officer,grant,{state:'GRANTED'})).status()).toBe(204)
  const file=await reporter.post(path+'/tep',{headers:await token(reporter),multipart:{
    file:{name:'tu-lieu-mau.pdf',mimeType:'application/pdf',buffer:Buffer.from('%PDF-1.4\n% Simulated attachment\n%%EOF')}}})
  expect(file.status()).toBe(201)
  const filePath='/api/tep/'+(await file.json()).id
  expect((await family.get(filePath)).status()).toBe(404)
  expect((await officer.put(filePath+'/chia-se?shared=true',{headers:await token(officer)})).status()).toBe(204)
  expect((await family.get(filePath)).status()).toBe(200)
  expect((await other.get(detail)).status()).toBe(404)
  expect((await other.get(filePath)).status()).toBe(404)
  expect((await send(family,path+'/trang-thai',{status:'RECEIVED',message:'Sai vai trò',version:0})).status()).toBe(403)
  expect((await officer.post(path+'/trang-thai',{data:{status:'RECEIVED',message:'Thiếu CSRF',version:0}})).status()).toBe(403)
  for(const [index,status] of ['RECEIVED','REVIEW','WAITING','REVIEW','ANSWERED','CLOSED','REVIEW'].entries()){
    const user=index===3?reporter:officer
    const message=index===3?'Bổ sung riêng của nhân chứng':'Cập nhật thử nghiệm '+index
    expect((await send(user,path+'/trang-thai',{status,message,version:index})).status()).toBe(204)
  }
  expect((await send(officer,path+'/trang-thai',{status:'ANSWERED',message:'Phiên bản cũ',version:2})).status()).toBe(409)
  const view=await (await family.get(detail)).json()
  expect(view.version).toBe(7);expect(view.story).toBeUndefined()
  expect(JSON.stringify(view)).not.toContain('Bổ sung riêng của nhân chứng')
  expect((await send(officer,grant,{state:'REVOKED'})).status()).toBe(204)
  expect((await family.get(detail)).status()).toBe(404)
  expect((await family.get(filePath)).status()).toBe(404)
 }finally{await Promise.all([reporter,officer,family,other].map(c=>c.dispose()))}
})

test('Điện thoại · đăng nhập, gửi tin, mở lại hồ sơ và đăng xuất',async({page})=>{
 await page.setViewportSize({width:390,height:844})
 await page.goto('/')
 await expect(page.getByRole('heading',{level:1})).toContainText('Góp một manh mối')
 await page.getByLabel('Tên tài khoản').fill('nguoidan')
 await page.getByLabel('Mật khẩu').fill(process.env.REPORTER_PASSWORD!)
 await page.getByRole('button',{name:'Đăng nhập'}).click()
 await page.getByRole('link',{name:'Gửi thông tin'}).click()
 await page.getByLabel('Tiêu đề').fill('Nhật ký minh họa')
 await page.getByLabel('Địa danh').fill('Địa danh mẫu')
 await page.getByLabel('Nguồn thông tin').fill('Nhật ký mô phỏng')
 await page.getByLabel('Nội dung lời kể').fill('Nội dung minh họa cho buổi trình diễn.')
 await page.getByRole('button',{name:'Gửi hồ sơ'}).click()
 await expect(page.getByRole('heading',{name:'Nhật ký minh họa'})).toBeVisible()
 await page.reload()
 await expect(page.getByRole('heading',{name:'Dòng thời gian'})).toBeVisible()
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy()
 await page.getByRole('button',{name:'Đăng xuất'}).click()
 await expect(page.getByLabel('Tên tài khoản')).toBeVisible()
})
