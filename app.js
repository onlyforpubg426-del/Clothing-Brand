const $ = s => document.querySelector(s)
const $$ = s => [...document.querySelectorAll(s)]
const asset=window.vantaAsset=path=>window.vantaFiles?.[path]||path
const icons = {
  heart:'<path d="M12 20.8 3.3 12a5.8 5.8 0 0 1 8.2-8.1l.5.6.5-.6a5.8 5.8 0 0 1 8.2 8.1Z"/>',
  bag:'<path d="M4.2 7.8h15.6L21 21H3L4.2 7.8Z"/><path d="M8.3 9V6a3.7 3.7 0 0 1 7.4 0v3"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
  search:'<circle cx="10.5" cy="10.5" r="7.7"/><path d="m16.2 16.2 5.2 5.2"/>',
  left:'<path d="M20 12H4m7-7-7 7 7 7"/>',
  right:'<path d="M4 12h16m-7-7 7 7-7 7"/>',
  play:'<path fill="currentColor" d="m6 4 13 8-13 8Z"/>',
  pause:'<path stroke-width="4" d="M7 5v14M17 5v14"/>',
  plus:'<path d="M5 12h14M12 5v14"/>', minus:'<path d="M5 12h14"/>',
  close:'<path d="m5 5 14 14M19 5 5 19"/>', menu:'<path d="M2 8h20M2 16h20"/>',
  check:'<path d="m4 12 5 5L20 6"/>'
}
const icon = key => `<svg aria-hidden="true" class="icon" viewBox="0 0 24 24">${icons[key]}</svg>`
$$('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)))

const looks = [
  ['Off Duty', 55, ['Canvas Work Jacket','Washed Black',185],['Baggy Jeans','Light Wash',120],['Axis Runner','Silver / White',145]],
  ['After Hours',50,['Leather Bomber','Oxblood',295],['Pleated Trousers','Black',145],['Studio Loafer','Black',175]],
  ['Low Key',44,['Heavyweight Hoodie','Heather Grey',115],['Cargo Pants','Dark Olive',135],['Cloud Runner','Cream',155]],
  ['Varsity',54,['Varsity Knit','Ink Navy',130],['Loose Fit Jeans','Mid Blue',120],['Court Low','Navy / Gum',105]],
  ['Tonal Shift',48,['Zip Hoodie','Taupe',125],['Wide Leg Jeans','Ash Black',130],['Flux Runner','Triple Black',155]],
  ['Fieldwork',46,['Utility Shell','Olive',195],['Utility Pants','Ecru',135],['Axis Runner','White / Silver',145]]
].map(([name,center,...items],i)=>({
  name, center, sheet:i<3?'a':'b', col:i%3,
  items:items.map(([name,color,price],j)=>({name,color,price,id:i*3+j,look:i,kind:j}))
}))
const collection = [
  [1,'Club 27 Crew','Bordeaux',125,'Heavyweight loopback cotton with a relaxed shoulder, ribbed trims and a weathered varsity print.'],
  [5,'Nord Knit','Oatmeal',155,'A chunky ribbed knit with a soft, oversized shape and a jacquard band that wraps around the sleeves.'],
  [2,'Circuit Track Jacket','Cobalt',175,'Lightweight crinkle nylon with a high stand collar, contrast chevron panels and a gathered hem.'],
  [0,'Apex Moto Jacket','Washed Black',325,'A boxy leather jacket with curved ivory stripes, a snap collar and silver zip hardware.'],
  [3,'Dock Jacket','Tobacco',245,'Brushed suede with a dark corduroy collar, two patch pockets and a cropped, straight cut.'],
  [4,'Loft Bomber','Sage',215,'A padded ripstop shell with wide quilted channels, a utility sleeve pocket and dense ribbed cuffs.']
].map(([mesh,name,color,price,description],i)=>({mesh,name,color,price,description,id:18+i,kind:0}))
const catalog = [...looks.flatMap(l=>l.items),...collection]
const sizes = [
  ['XS','S','M','L','XL','XXL'],
  ['24','26','28','30','32','34','36','38'],
  ['36','37','38','39','40','41','42','43','44','45','46']
]
const sizeText = ['Size','Waist (in)','EU size']
const money = price => '$'+price.toLocaleString('en-US')
const sum = items => items.reduce((v,item)=>v+item.price,0)
const num = i => String(i+1).padStart(2,'0')
const runway = $('.runway'), dialog = $('dialog'), content = $('#content')
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let current = 0, timer, bag = [], saved = []
try {
  saved = JSON.parse(localStorage.getItem('vanta.saved')||'[]')
    .filter(i=>Number.isInteger(i)&&looks[i])
  bag = JSON.parse(localStorage.getItem('vanta.bag')||'[]')
    .filter(b=>Number.isInteger(b.id)&&catalog[b.id]&&sizes[catalog[b.id].kind].includes(b.size)&&Number.isSafeInteger(b.qty)&&b.qty>0)
} catch {}
function sync(){
  $('#count').textContent = '('+bag.reduce((v,b)=>v+b.qty,0)+')'
  const heart = $('[data-action=save]')
  heart.setAttribute('aria-pressed',saved.includes(current))
  heart.setAttribute('aria-label',saved.includes(current)?'Unsave this look':'Save this look')
  $('.tools [data-action=saved]').classList.toggle('hasSaved', !!saved.length)
  try{
    localStorage.setItem('vanta.saved',JSON.stringify(saved))
    localStorage.setItem('vanta.bag',JSON.stringify(bag))
  }catch{}
}

// Each photo sheet shares a common background and a separate crop for each subject.
function model(i){
  const {sheet,col,center} = looks[i]
  return `<span class="model" style="--models:url(${asset('assets/looks-'+sheet+'.png')});--mx:${(col*100+center-50)/2}%"></span>`
}
function art(item){
  if(item.mesh!==undefined)return `<span class="art" style="--items:url(${asset('assets/rail/cloth'+(item.mesh>>1)+'.png')});--ix:0%;--iy:${100*(item.mesh%2)}%;--size:200% 200%;--w:84%;--ratio:1"></span>`
  const {sheet,col}=looks[item.look]
  const [y,size,w,ratio]=[
    [0,'300% 300%',78,'1'],
    [60.5,'300% 226%',62,'100 / 133'],
    [100,'300% 480%',91,'100 / 62.5']
  ][item.kind]
  return `<span class="art" style="--items:url(${asset('assets/items-'+sheet+'.png')});--ix:${col*50}%;--iy:${y}%;--size:${size};--w:${w}%;--ratio:${ratio}"></span>`
}
const info = item=>`<span class="info"><strong>${item.name}</strong><span class="muted">${item.color}</span><span class="cost">${money(item.price)}</span></span>`
runway.innerHTML = looks.map((l,i)=>`<div class="figure" data-index="${i}">${model(i)}</div>`).join('')
$('.steps').innerHTML = looks.map((l,i)=>`<button data-action="goto" data-id="${i}" aria-label="Look ${num(i)}, ${l.name}"></button>`).join('')
const figures = $$('.figure')
// Interpolate adjacent slots during a drag. CSS handles the remaining travel on release.
const slots = [
  ['0cqw','0%','1','1','0px'],
  ['var(--near)','5%','var(--shrink)','var(--fade)','var(--blur)'],
  ['var(--far)','6%','.61','.43','6px'],
  ['var(--edge)','6%','.5','0','7px']
]
function place(fig,offset){
  const distance=Math.min(3,Math.abs(offset))
  const index=Math.floor(distance), fraction=distance-index
  const values=slots[index].map((from,k)=>fraction?
    `calc(${from} * ${1-fraction} + ${slots[index+1][k]} * ${fraction})`:from)
  if(offset<0)values[0]=`calc(-1 * ${values[0]})`
  const keys=['--x','--y','--s','--o','--b']
  keys.forEach((key,k)=>fig.style.setProperty(key,values[k]))
  fig.style.zIndex=3-Math.round(distance)
}
function move(step){
  const n=looks.length
  current = (current+step+n)%n
  const look=looks[current]
  $('.caption').innerHTML=`<div class="eyebrow">LOOK ${num(current)} <i>/</i> <span class="muted">06</span></div><h1 class="enter">${look.name}</h1>`
  $('.pins')?.remove()
  figures.forEach((fig,i)=>{
    let pos = (i-current+n)%n
    if(pos>3 || (pos===3&&step>0))pos-=n
    const prev = Number(fig.dataset.pos)
    // Move the hidden model to the incoming side before it slides into view.
    if(Math.abs(pos-prev)>3) {
      fig.style.transition='none'
      place(fig,Math.sign(pos||step)*3)
      fig.getBoundingClientRect()
      fig.style.transition=''
    }
    fig.dataset.pos=pos
    place(fig,pos)
    fig.setAttribute('aria-hidden',pos!==0)
    if(pos===0){
      fig.querySelector('.model').setAttribute('role','img')
      fig.querySelector('.model').setAttribute('aria-label',look.name+' — '+look.items.map(p=>p.color+' '+p.name).join(', '))
    }
    const dot=$('.steps').children[i]
    if(i===current)dot.setAttribute('aria-current','true')
    else dot.removeAttribute('aria-current')
  })
  const shoeX=[66,55,61,64,65,60]
  const coords=[[65,29],[34,62],[shoeX[current],93]]
  figures[current].insertAdjacentHTML('beforeend',`<div class="pins">${look.items.map((item,j)=>
    `<button class="pin" style="left:${coords[j][0]}%;top:${coords[j][1]}%;animation-delay:${.32+.06*j}s" aria-label="View ${item.name}" data-action="product" data-id="${item.id}"></button>`).join('')}</div>`)
  $('.pieces').innerHTML=look.items.map((item,j)=>`<button class="piece" data-action="product" data-id="${item.id}">
    <span class="enter product" style="animation-delay:${.05*j}s">${art(item)}${info(item)}</span>
    <span class="add">${icon('plus')}</span></button>`).join('')
  $('#price').textContent=money(sum(look.items))
  sync()
}
function jump(index){move((index-current+9)%6-3)}
function play(on){
  clearInterval(timer)
  timer=on?setInterval(()=>move(1),5500):null
  $('[data-action=play]').innerHTML=on?icon('pause')+'Pause':icon('play')+'Play'
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)play(false)})
document.addEventListener('focusin',e=>{if(timer && !e.target.closest('[data-action=play]'))play(false)})
document.addEventListener('keydown',e=>{
  if(dialog.open||$('#lookbook').hidden||!['ArrowLeft','ArrowRight'].includes(e.key)||e.altKey||e.metaKey||e.ctrlKey)return
  e.preventDefault()
  play(false)
  move(e.key==='ArrowLeft'?-1:1)
})
for(const event of ['pointerover','pointerout','focusin','focusout']){
  document.addEventListener(event,e=>{
    const product=e.target.closest('.pin,.piece')
    if(!product)return
    const active=event==='pointerover'||event==='focusin'
    $$(`main [data-id="${product.dataset.id}"][data-action=product]`).forEach(el=>el.classList.toggle('active',active))
  })
}

let gesture
runway.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||e.target.closest('.pin'))return
  play(false)
  const travel=parseFloat(getComputedStyle(runway).getPropertyValue('--near'))*runway.clientWidth/100
  gesture={x:e.clientX,y:e.clientY,time:e.timeStamp,travel,fig:e.target.closest('.figure'),id:e.pointerId}
  runway.setPointerCapture(e.pointerId)
})
runway.addEventListener('pointermove',e=>{
  if(gesture?.id!==e.pointerId)return
  const dx=e.clientX-gesture.x
  if(Math.abs(dx)>6)gesture.drag=true
  if(gesture.drag&&!reduced.matches){
    runway.classList.add('dragging')
    const shift=Math.max(-1,Math.min(1,dx/gesture.travel))
    for(const fig of figures){
      let offset=Number(fig.dataset.pos)
      if(Math.abs(offset)===3)offset=shift>0?-3:3
      place(fig,offset+shift)
    }
  }
})
function endDrag(e){
  if(gesture?.id!==e.pointerId)return
  const {x,y,time,drag,fig}=gesture
  gesture=null
  runway.classList.remove('dragging')
  const dx=e.clientX-x
  if(e.type==='pointerup' && (Math.abs(dx)>42 || (Math.abs(dx)>13&&e.timeStamp-time<190))){
    const step=dx<0?1:-1
    if(drag)figures[(current+3)%6].dataset.pos=3*step
    move(step)
  }else if(e.type==='pointerup'&&!drag&&fig&&Math.abs(e.clientY-y)<10&&+fig.dataset.pos){
    jump(+fig.dataset.index)
  }else{
    figures.forEach(fig=>place(fig,+fig.dataset.pos))
  }
}
runway.addEventListener('pointerup',endDrag)
runway.addEventListener('pointercancel',endDrag)
runway.addEventListener('lostpointercapture',endDrag)
move(0)

let historyStack=[], page, closing=false
function sheet(title,html,footer=''){
  $('#drawerTitle').textContent=title
  $('[data-action=back]').hidden=!historyStack.length
  content.innerHTML=html
  $('#footer').innerHTML=footer
  if(!dialog.open)dialog.showModal()
  else $('[data-action=close]').focus({preventScroll:true})
  content.scrollTop=0
}
function closeSheet(){
  if(!dialog.open||closing)return
  closing=true
  dialog.classList.add('closing')
  setTimeout(()=>{
    dialog.close()
    dialog.classList.remove('closing')
    closing=false
    historyStack=[]
    page=null
  },reduced.matches?0:245)
}
dialog.addEventListener('cancel',e=>{e.preventDefault();closeSheet()})
dialog.addEventListener('click',e=>{if(e.clientX<dialog.getBoundingClientRect().left)closeSheet()})

const cta=(action,title,graphic='')=>`<button class="primary" data-action="${action}">${graphic?icon(graphic):''}${title}</button>`
const empty=(title,graphic,action,label)=>`<div class="empty">${icon(graphic)}<h3>${title}</h3>${cta(action,label)}</div>`
const lookGrid = list=>`<div class="tiles">${list.map(i=>`<button class="tile" data-action="goto" data-id="${i}">
  <span class="preview">${model(i)}</span><strong>${num(i)} &nbsp; ${looks[i].name}</strong></button>`).join('')}</div>`
function results(){
  const q=(page.query||'').toLowerCase().trim()
  const list=catalog.filter(p=>(!page.filter||p.kind===page.filter-1)&&
    (p.name+' '+p.color+' '+(looks[p.look]?.name||'The Rail')).toLowerCase().includes(q))
  $('#results').innerHTML=list.length?`<div class="tiles">${list.map(p=>`<button class="tile" data-action="product" data-id="${p.id}">${art(p)}${info(p)}</button>`).join('')}</div>`:
    '<p class="muted">No pieces found. Try a different name or color.</p>'
}
function openPage(key,id){
  if(dialog.open)historyStack.push({...page,scroll:content.scrollTop})
  page={key,id}
  render()
}
function render(){
  const {key,id}=page
  switch(key){
    case 'menu':
      sheet('Menu','<div class="menu"><button data-action="lookbook">Lookbook</button><button data-action="rail">The Rail</button><button data-action="shop">Shop</button><button data-action="about">About</button></div>')
      break
    case 'about':
      sheet('About VANTA',`<div class="about">
        <div class="lineup" role="img" aria-label="Three VANTA models in workwear, leather and fleece"></div>
        <h3>Made for the in-between.</h3>
        <p>VANTA is a streetwear label for the hours between work and wherever the night takes you.</p>
        <p>Our first collection pairs boxy jackets and soft knits with wide cuts and low-profile shoes. Six looks, built to be mixed.</p>
        <p class="muted">This concept store uses generated photography and sample prices in USD.</p></div>`,cta('looks','Explore the lookbook'))
      break
    case 'saved':
      sheet('Saved looks',saved.length?lookGrid(saved):empty('No saved looks yet','heart','looks','Browse looks'))
      break
    case 'looks':
      sheet('All looks',lookGrid(looks.map((_,i)=>i)))
      break
    case 'search':
      sheet('Search','<input type="search" aria-label="Search by item, color or look" placeholder="Search by item, color or look"><div id="results"></div>')
      $('input').value=page.query||''
      $('input').oninput=e=>{page.query=e.target.value;results()}
      if(!page.scroll)$('input').focus()
      results()
      break
    case 'shop':
      sheet('Shop',`<div class="filters">${['All','Tops','Bottoms','Shoes'].map((title,i)=>
        `<button aria-pressed="${i===(page.filter||0)}" data-action="filter" data-id="${i}">${title}</button>`).join('')}</div><div id="results"></div>`)
      results()
      break
    case 'bundle':
    case 'product':{
      const single=key==='product'
      const items=single?[catalog[id]]:looks[current].items
      const form=items.map(item=>`
        ${single?art(item)+info(item):`<div class="group">${art(item)}${info(item)}</div>`}
        <label class="sizeLabel">${sizeText[item.kind]}
          <select aria-label="${item.name} — ${sizeText[item.kind]}" data-id="${item.id}" required>
            <option value="">Select size</option>
            ${sizes[item.kind].map(size=>`<option>${size}</option>`).join('')}
          </select>
        </label>`).join('')
      sheet(single?'Piece details':looks[current].name,`<form id="sizes">${form}</form>`,
        `<button form="sizes" class="primary">${icon('bag')}Add to bag · ${money(sum(items))}</button>`)
      if(single && items[0].mesh!==undefined)$('#sizes').insertAdjacentHTML('beforeend',`<button type="button" class="textLink" data-action="rail" data-id="${id-18}">View in 360°</button>`)
      $('#sizes').onsubmit=e=>{
        e.preventDefault()
        $$('select').forEach(el=>{
          const id=+el.dataset.id, size=el.value
          addPiece(id,size)
        })
        sync()
        historyStack=[]
        page={key:'bag'}
        render()
      }
      break
    }
    case 'bag':
    case 'checkout':{
      const review=key==='checkout'
      const subtotal=money(bag.reduce((v,b)=>v+catalog[b.id].price*b.qty,0))
      const lines=bag.map(({id,size,qty},i)=>{
        const item=catalog[id]
        return `<div class="bagRow">${art(item)}<div class="info"><strong>${item.name}</strong><span class="muted">${item.color}</span>
          <span class="muted">${sizeText[item.kind]} ${size}</span>
          ${review?`<span>Qty ${qty}</span>`:`<div class="quantity">
          <button data-action="minus" data-id="${i}" aria-label="Decrease quantity of ${item.name}">${icon('minus')}</button>${qty}
          <button data-action="more" data-id="${i}" aria-label="Increase quantity of ${item.name}">${icon('plus')}</button>
          <button data-action="remove" data-id="${i}" class="textLink">Remove</button></div>`}</div>
          <strong class="cost">${money(item.price*qty)}</strong></div>`
      }).join('')
      sheet(review?'Demo checkout':'Shopping bag',bag.length?lines:empty('Your bag is empty','bag','shop','Shop the collection'),
        bag.length?`<div class="total"><span>${review?'Total':'Subtotal'} · USD</span><strong>${subtotal}</strong></div>`+
        (review?'<p class="muted" style="margin-bottom:16px">Prototype only. No payment will be taken or order shipped.</p>'+cta('finish','Complete demo order'):cta('checkout','Demo checkout')):'')
      break
    }
    case 'finish':
      sheet('Demo checkout',empty('Demo complete','check','close','Back to lookbook')+'<p class="muted" style="text-align:center">No order was placed or payment taken.</p>')
  }
  if(page.scroll)content.scrollTop=page.scroll
}
document.addEventListener('click',e=>{
  const button=e.target.closest('[data-action]')
  if(!button||closing)return
  const action=button.dataset.action, id=Number(button.dataset.id)
  if(action==='play')return play(!timer)
  play(false)
  switch(action){
    case 'rail':
      closeSheet()
      route(true,Number.isInteger(id)?id:null)
      break
    case 'lookbook':
      closeSheet()
      if($('#lookbook').hidden)route(false)
      else if(!dialog.open)openPage('looks')
      break
    case 'prev':move(-1);break
    case 'next':move(1);break
    case 'goto':
      closeSheet()
      if($('#lookbook').hidden)route(false)
      jump(id)
      window.scrollTo({top:0,behavior:'instant'})
      break
    case 'save':
      saved=saved.includes(current)?saved.filter(i=>i!==current):[current,...saved]
      sync()
      break
    case 'filter':
      page.filter=id
      $$('.filters button').forEach(b=>b.setAttribute('aria-pressed',b===button))
      results()
      break
    case 'more':
    case 'minus':
    case 'remove':
      bag[id].qty+=action==='more'?1:-1
      if(action==='remove'||!bag[id].qty)bag.splice(id,1)
      sync()
      page.scroll=content.scrollTop
      render()
      $(`[data-action="${action}"][data-id="${Math.min(id,bag.length-1)}"]`)?.focus({preventScroll:true})
      break
    case 'finish':
      bag=[]
      sync()
      historyStack=[]
      page={key:'finish'}
      render()
      break
    case 'close':closeSheet();break
    case 'back':page=historyStack.pop();render();break
    default:openPage(action,id)
  }
})

function addPiece(id,size){
  const same=bag.find(b=>b.id===id && b.size===size)
  if(same)same.qty++
  else bag.push({id,size,qty:1})
}
const rail=$('#rail'), stage=$('#stage')
let engine, loading, activePiece=2, inspecting=false, chosenSize, pagerMotion
function selectPiece(index,detail=false){
  const changed=index!==activePiece || detail!==inspecting
  const pager=$('.rail-bar .pager')
  const before=detail!==inspecting&&!reduced.matches?pager.getBoundingClientRect():null
  activePiece=(index+collection.length)%collection.length
  inspecting=detail
  const item=collection[activePiece]
  rail.classList.toggle('zoom',detail)
  for(const s of ['#pieceDetails','.spin-tools','#railBack'])$(s).hidden=!detail
  for(const s of ['.rail-heading','.rail-caption','#inspect'])$(s).hidden=detail
  if(before){
    pagerMotion?.cancel()
    const after=pager.getBoundingClientRect()
    pagerMotion=pager.animate([
      {transform:`translate(${before.left-after.left}px,${before.top-after.top}px)`},
      {transform:'translate(0,0)'}
    ],{duration:580,easing:'cubic-bezier(.25,.1,.16,1)'})
  }
  $('.rail-bar .position').innerHTML=num(activePiece)+' <span>/</span> 06'
  if(changed || !$('.rail-caption').children.length){
    $('.rail-caption').innerHTML=`<div class="enter"><h2>${item.name}</h2><span class="muted">${item.color}</span><span class="dot">·</span>${money(item.price)}</div>`
    $('.details-text').innerHTML=`<div class="enter"><div class="eyebrow">THE RAIL &nbsp; / &nbsp; ${num(activePiece)}</div><h2>${item.name}</h2>
      <div class="detail-price">${item.color} &nbsp; · &nbsp; ${money(item.price)}</div><p>${item.description}</p></div>`
    chosenSize=null
    $('#sizeMessage').textContent=''
    $('.sizeOptions').innerHTML=sizes[0].map(s=>`<button aria-pressed="false">${s}</button>`).join('')
  }
  engine?.select(activePiece,detail)
}
function stepRail(delta){selectPiece(activePiece+delta,inspecting)}
$('#railPrev').onclick=()=>stepRail(-1)
$('#railNext').onclick=()=>stepRail(1)
$('#inspect').onclick=()=>selectPiece(activePiece,true)
$('#railBack').onclick=()=>selectPiece(activePiece)
$('#rotateLeft').onclick=()=>engine?.turn(-Math.PI/4)
$('#rotateRight').onclick=()=>engine?.turn(Math.PI/4)
$('#spin').onclick=()=>engine?.turn(2*Math.PI)
$('.sizeOptions').onclick=e=>{
  if(e.target.tagName!=='BUTTON')return
  chosenSize=e.target.textContent
  $$('.sizeOptions button').forEach(b=>b.setAttribute('aria-pressed',b===e.target))
  $('#sizeMessage').textContent=''
}
$('#railAdd').onclick=()=>{
  if(!chosenSize){
    $('#sizeMessage').textContent='Choose a size to continue'
    $('.sizeOptions button').focus()
    return
  }
  addPiece(collection[activePiece].id,chosenSize)
  sync()
  openPage('bag')
}
document.addEventListener('keydown',e=>{
  if(rail.hidden||dialog.open||e.altKey||e.metaKey||e.ctrlKey)return
  if(e.key==='Escape'&&inspecting){selectPiece(activePiece);$('#inspect').focus()}
  if(['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault()
    stepRail(e.key==='ArrowRight'?1:-1)
  }
})
function loadRail(){
  if(loading)return loading
  loading=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    script.src=window.vantaFiles?asset('assets/rail/scene.js'):'assets/rail/scene.js?v=3'
    script.onerror=reject
    script.onload=async()=>{
      try{
        engine=await window.createRail(stage,collection,selectPiece,reduced)
        $('#loading').hidden=true
        resolve()
      }catch(err){reject(err)}
    }
    document.body.append(script)
  })
  return loading
}
async function route(show,index=null,storeRoute=true){
  play(false)
  $('#lookbook').hidden=show
  rail.hidden=!show
  document.title='VANTA — '+(show?'The Rail':'Lookbook')
  $$('nav [aria-current]').forEach(btn=>btn.removeAttribute('aria-current'))
  $(show?'nav [data-action=rail]':'nav [data-action=lookbook]').setAttribute('aria-current','page')
  const hash=show?'#rail':'#lookbook'
  if(storeRoute&&location.hash!==hash)history.pushState(null,'',hash)
  window.scrollTo(0,0)
  if(!show){engine?.pause();return}
  selectPiece(index??activePiece,index!==null)
  try{
    await loadRail()
    if(!rail.hidden){
      engine.resume()
      engine.select(activePiece,inspecting)
    }
  }catch(error){
    console.error(error)
    $('#loading').textContent='The 3D view could not load. Browse the collection in Shop.'
  }
}
window.addEventListener('hashchange',()=>{closeSheet();route(location.hash==='#rail',null,false)})
if(location.hash==='#rail')route(true,null,false)

