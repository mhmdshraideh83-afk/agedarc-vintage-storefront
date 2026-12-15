(() => {
  const cfg = window.ARCHIVE_CONFIG || {};
  const sbReady = Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase?.createClient);
  const supabase = sbReady ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey) : null;
  const adminEmail = (cfg.adminEmail || '').toLowerCase();
  const phone = (cfg.whatsappNumber || '962787296626').replace(/\D/g, '');
  const statusLabels = {new:'NEW', confirmed:'CONFIRMED', preparing:'PREPARING', shipped:'SHIPPED', completed:'COMPLETED', cancelled:'CANCELLED'};
  let products = [], orders = [], selected = 'All', user = null, previewUrl = null, toastTimer, currentOrderProduct = null;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = n => `${Number(n || 0).toFixed(Number(n) % 1 ? 2 : 0)} JOD`;
  const showToast = message => { const t=$('#toast'); t.textContent=message; t.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.classList.remove('show'),2800); };
  const loginHint = message => { $('#setup-hint').textContent=message; };
  const phoneForWhatsApp = raw => {
    let value=String(raw || '').replace(/\D/g,'');
    if(value.startsWith('00')) value=value.slice(2);
    if(value.startsWith('0')) value=`962${value.slice(1)}`;
    else if(value.startsWith('7')) value=`962${value}`;
    return value;
  };

  function renderProducts() {
    const grid=$('#product-grid'), note=$('#empty-note'), sort=$('#sort')?.value || 'new';
    let list = products.filter(p => selected === 'All' || p.category === selected);
    if (sort === 'low') list.sort((a,b)=>Number(a.price)-Number(b.price));
    if (sort === 'high') list.sort((a,b)=>Number(b.price)-Number(a.price));
    $('#piece-count').textContent=String(products.length).padStart(2,'0');
    grid.innerHTML = list.map(p=>`<article class="product-card"><div class="product-photo">${p.image_url ? `<img src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy">` : `<div class="photo-placeholder"><span>✳</span>PHOTO COMING SOON</div>`}<span class="product-tag">${esc(p.category || 'ARCHIVE')}</span><button class="product-buy" data-order="${esc(p.id)}">PLACE ORDER ↗</button></div><div class="product-info"><span class="product-title">${esc(p.name)}</span><span class="product-price">${money(p.price)}</span><span class="product-meta">${esc(p.size ? `SIZE ${p.size} · ` : '')}${esc(p.category || 'ONE OF ONE')}</span></div></article>`).join('');
    note.classList.toggle('hidden', list.length > 0);
    grid.querySelectorAll('[data-order]').forEach(btn=>btn.addEventListener('click',()=>orderProduct(btn.dataset.order)));
  }
  async function loadProducts() {
    if (!supabase) { products=[]; renderProducts(); return; }
    const {data,error}=await supabase.from('arc_archive_products_v1').select('*').order('created_at',{ascending:false});
    if(error){ console.error(error); showToast('Could not load the archive. Check Supabase setup.'); products=[]; }
    else products=data || [];
    renderProducts(); if(user) renderInventory();
  }
  function orderProduct(id) {
    const p=products.find(x=>String(x.id)===String(id)); if(!p)return;
    if(!supabase){showToast('Ordering is not available right now.');return;}
    currentOrderProduct=p; $('#order-product-id').value=p.id; $('#customer-quantity').value='1';
    $('#order-product-summary').innerHTML=`<strong>${esc(p.name)}</strong><span>${esc(p.category)}${p.size?` · SIZE ${esc(p.size)}`:''}</span><b>${money(p.price)} / EACH</b>`;
    $('#order-total').textContent=money(p.price); $('#order-status').textContent=''; $('#order-dialog').showModal();
  }
  function setAdminState(signedIn) { $('#login-panel').classList.toggle('hidden',signedIn); $('#dashboard').classList.toggle('hidden',!signedIn); }
  function resetForm() { $('#product-form').reset(); $('#edit-id').value=''; $('#save-product').textContent='PUBLISH PIECE ↗'; $('#cancel-edit').classList.add('hidden'); $('#image-preview').classList.add('hidden'); if(previewUrl) URL.revokeObjectURL(previewUrl); previewUrl=null; $('#save-status').textContent=''; }
  function renderInventory() {
    const root=$('#inventory-list'); $('#inventory-count').textContent=products.length; $('#tab-product-count').textContent=products.length;
    root.innerHTML=products.map(p=>`<div class="inventory-item"><div class="inventory-thumb">${p.image_url?`<img src="${esc(p.image_url)}" alt="">`:'NO PHOTO'}</div><div><strong>${esc(p.name)}</strong><small>${esc(p.category)} · ${esc(p.size || 'NO SIZE')} · ${money(p.price)}</small></div><div class="inventory-actions"><button data-edit="${esc(p.id)}">EDIT</button><button data-delete="${esc(p.id)}">DELETE</button></div></div>`).join('') || '<p class="muted">No pieces yet. Add your first one above.</p>';
    root.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editProduct(b.dataset.edit));
    root.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>deleteProduct(b.dataset.delete));
  }
  function editProduct(id) {
    const p=products.find(x=>String(x.id)===String(id)); if(!p)return;
    $('#edit-id').value=p.id; $('#product-name').value=p.name; $('#product-category').value=p.category; $('#product-size').value=p.size||''; $('#product-price').value=p.price; $('#product-description').value=p.description||''; $('#save-product').textContent='SAVE CHANGES ↗'; $('#cancel-edit').classList.remove('hidden');
    if(p.image_url){ $('#image-preview').innerHTML=`<img src="${esc(p.image_url)}" alt="Current product photo">`; $('#image-preview').classList.remove('hidden'); }
    switchAdminTab('products'); $('#product-form').scrollIntoView({behavior:'smooth',block:'center'});
  }
  async function deleteProduct(id) {
    if(!user || !confirm('Remove this piece from the archive?'))return;
    const {error}=await supabase.from('arc_archive_products_v1').delete().eq('id',id);
    if(error){showToast('Delete failed. Check your admin permissions.');return;}
    products=products.filter(p=>String(p.id)!==String(id)); renderProducts(); renderInventory(); showToast('Piece removed.');
  }
  async function uploadPhoto(file, id) {
    if(!file)return null;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG, or WebP image.');
    if(file.size > 8*1024*1024) throw new Error('Image must be 8 MB or smaller.');
    const ext=file.type==='image/png'?'png':file.type==='image/webp'?'webp':'jpg';
    const path=`${id}/${crypto.randomUUID()}.${ext}`;
    const {error}=await supabase.storage.from(cfg.storageBucket || 'arc-archive-storefront-images-v1').upload(path,file,{cacheControl:'3600',upsert:false,contentType:file.type});
    if(error) throw error;
    return supabase.storage.from(cfg.storageBucket || 'arc-archive-storefront-images-v1').getPublicUrl(path).data.publicUrl;
  }
  async function loadOrders() {
    if(!supabase || !user)return;
    const {data,error}=await supabase.from('arc_archive_orders_v1').select('*').order('created_at',{ascending:false});
    if(error){console.error(error);showToast('Could not load orders. Check admin access.');return;}
    orders=data || []; renderOrders();
  }
  function renderOrders() {
    const root=$('#orders-list'); $('#orders-count').textContent=orders.length; $('#tab-order-count').textContent=orders.length;
    root.innerHTML=orders.map(o=>{
      const items=Array.isArray(o.items)?o.items:[];
      const itemHtml=items.map(i=>`<li>${esc(i.name)} × ${Number(i.quantity)||1}${i.size?` · ${esc(i.size)}`:''} <span>${money(i.price)}</span></li>`).join('');
      const date=new Date(o.created_at).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'});
      const wa=phoneForWhatsApp(o.phone);
      return `<article class="order-card"><div class="order-card-head"><div><p class="eyebrow">${esc(o.order_number || 'ORDER')} · ${esc(date)}</p><h4>${esc(o.customer_name)}</h4></div><label class="status-control">STATUS<select data-order-status="${esc(o.id)}">${Object.entries(statusLabels).map(([key,label])=>`<option value="${key}" ${o.order_status===key?'selected':''}>${label}</option>`).join('')}</select></label></div><div class="order-customer"><a href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">${esc(o.phone)} · MESSAGE ↗</a><span>${esc(o.governorate)} · ${esc(o.city)}</span><span>${esc(o.address)}</span>${o.notes?`<span>NOTE: ${esc(o.notes)}</span>`:''}</div><ul class="order-items">${itemHtml}</ul><div class="order-card-foot"><span>${items.reduce((n,i)=>n+(Number(i.quantity)||1),0)} ITEM(S)</span><strong>${money(o.total_price)}</strong></div></article>`;
    }).join('') || '<p class="muted orders-empty">No orders yet. New customer orders will appear here.</p>';
    root.querySelectorAll('[data-order-status]').forEach(select=>select.addEventListener('change',()=>updateOrderStatus(select.dataset.orderStatus,select.value)));
  }
  async function updateOrderStatus(id,status) {
    const {error}=await supabase.from('arc_archive_orders_v1').update({order_status:status}).eq('id',id);
    if(error){showToast('Could not update order status.');await loadOrders();return;}
    const o=orders.find(row=>String(row.id)===String(id)); if(o)o.order_status=status;
    showToast('Order status updated.');
  }
  function switchAdminTab(tab) {
    document.querySelectorAll('.admin-tab').forEach(b=>b.classList.toggle('active',b.dataset.adminTab===tab));
    $('#products-panel').classList.toggle('hidden',tab!=='products'); $('#orders-panel').classList.toggle('hidden',tab!=='orders');
    if(tab==='orders')loadOrders();
  }
  $('#login-form').addEventListener('submit', async e=>{
    e.preventDefault(); if(!supabase){loginHint('Connect a Supabase project first. Follow SETUP.md, then refresh this page.');return;}
    const email=$('#admin-email').value.trim().toLowerCase(), password=$('#admin-password').value;
    if(adminEmail && email!==adminEmail){loginHint('This email is not the configured admin account.');return;}
    loginHint('Signing in…');
    const {data,error}=await supabase.auth.signInWithPassword({email,password});
    if(error){loginHint(error.message);return;}
    if(adminEmail && data.user.email.toLowerCase()!==adminEmail){await supabase.auth.signOut();loginHint('This account does not have studio access.');return;}
    user=data.user; setAdminState(true); $('#admin-password').value=''; loginHint(''); await loadProducts(); renderInventory(); await loadOrders();
  });
  $('#product-form').addEventListener('submit',async e=>{
    e.preventDefault(); if(!user || !supabase){showToast('Sign in to publish pieces.');return;}
    const save=$('#save-product'), status=$('#save-status'), id=$('#edit-id').value || crypto.randomUUID(); save.disabled=true; status.textContent='SAVING…';
    try {
      const file=$('#product-image').files[0]; let imageUrl=null;
      if(file){status.textContent='UPLOADING PHOTO…';imageUrl=await uploadPhoto(file,id);}
      const previous=products.find(p=>String(p.id)===String(id));
      const record={id,name:$('#product-name').value.trim(),category:$('#product-category').value,size:$('#product-size').value.trim(),price:Number($('#product-price').value),description:$('#product-description').value.trim(),image_url:imageUrl || previous?.image_url || null};
      const {error}=await supabase.from('arc_archive_products_v1').upsert(record);
      if(error)throw error;
      status.textContent='PUBLISHED'; resetForm(); await loadProducts(); showToast('Piece saved to the archive.');
    } catch(err) { console.error(err); status.textContent=''; showToast(err.message || 'Could not save. Check your setup.'); }
    finally { save.disabled=false; }
  });
  $('#order-form').addEventListener('submit',async e=>{
    e.preventDefault(); if(!supabase || !currentOrderProduct)return;
    const button=$('#submit-order'), status=$('#order-status'), quantity=Number($('#customer-quantity').value);
    if(!Number.isInteger(quantity) || quantity<1 || quantity>10){status.textContent='Choose a quantity from 1 to 10.';return;}
    button.disabled=true; status.textContent='SENDING ORDER…';
    const order={
      customer_name:$('#customer-name').value.trim(), phone:$('#customer-phone').value.trim(),
      governorate:$('#customer-governorate').value.trim(), city:$('#customer-city').value.trim(),
      address:$('#customer-address').value.trim(), notes:$('#customer-notes').value.trim(),
      items:[{product_id:currentOrderProduct.id,name:currentOrderProduct.name,price:Number(currentOrderProduct.price),quantity,size:currentOrderProduct.size||''}],
      total_price:Number(currentOrderProduct.price)*quantity, order_status:'new'
    };
    try {
      const {error}=await supabase.from('arc_archive_orders_v1').insert(order);
      if(error)throw error;
      const message=`Hello, I placed an order for ${currentOrderProduct.name} × ${quantity}. Total: ${money(order.total_price)}.`;
      status.innerHTML=`ORDER RECEIVED. We'll confirm with you on WhatsApp. <a href="https://wa.me/${phone}?text=${encodeURIComponent(message)}" target="_blank" rel="noopener">CHAT WITH THE STORE ↗</a>`;
      status.classList.add('order-success'); $('#order-form').reset(); $('#customer-quantity').value='1';
      $('#bag-count').textContent=String(Number($('#bag-count').textContent)+quantity).padStart(2,'0');
    } catch(err){console.error(err);status.textContent=err.message || 'Could not save your order. Try again or contact us on WhatsApp.';}
    finally {button.disabled=false;}
  });
  $('#customer-quantity').addEventListener('input',()=>{if(currentOrderProduct){const q=Math.max(1,Number($('#customer-quantity').value)||1);$('#order-total').textContent=money(Number(currentOrderProduct.price)*q);}});
  $('#product-image').addEventListener('change',e=>{const file=e.target.files[0];if(!file)return;if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(file);$('#image-preview').innerHTML=`<img src="${previewUrl}" alt="Photo preview">`;$('#image-preview').classList.remove('hidden');});
  $('#cancel-edit').onclick=resetForm;
  $('#signout').onclick=async()=>{await supabase?.auth.signOut();user=null;setAdminState(false);resetForm();};
  $('#refresh-products').onclick=loadProducts; $('#refresh-orders').onclick=loadOrders; $('#sort').onchange=renderProducts;
  document.querySelectorAll('.admin-tab').forEach(b=>b.onclick=()=>switchAdminTab(b.dataset.adminTab));
  document.querySelectorAll('.filter').forEach(b=>b.onclick=()=>{selected=b.dataset.category;document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x===b));renderProducts();});
  document.querySelectorAll('.category-card').forEach(a=>a.onclick=()=>{selected=a.dataset.filter;document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x.dataset.category===a.dataset.filter));});
  document.querySelectorAll('.admin-open').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();$('#admin-dialog').showModal();}));
  $('.dialog-close').onclick=()=>$('#admin-dialog').close(); $('#admin-dialog').addEventListener('click',e=>{if(e.target===$('#admin-dialog'))$('#admin-dialog').close();});
  $('.order-close').onclick=()=>$('#order-dialog').close(); $('#order-dialog').addEventListener('click',e=>{if(e.target===$('#order-dialog'))$('#order-dialog').close();});
  $('.search-trigger').onclick=()=>{const q=prompt('Search the archive');if(q){const term=q.toLowerCase();const found=products.find(p=>p.name.toLowerCase().includes(term)||p.category.toLowerCase().includes(term));if(found){selected='All';renderProducts();$('#latest').scrollIntoView({behavior:'smooth'});}else showToast('No matching pieces yet.');}};
  if(cfg.adminEmail) $('#admin-email').value=cfg.adminEmail;
  if(!sbReady) loginHint('Supabase is not configured yet. Add the project URL and public anon key to config.js.');
  loadProducts();
  if(location.hash==='#admin')$('#admin-dialog').showModal();
  window.addEventListener('hashchange',()=>{if(location.hash==='#admin' && !$('#admin-dialog').open)$('#admin-dialog').showModal();});
  if(supabase) supabase.auth.getSession().then(async({data})=>{const u=data.session?.user;if(u && (!adminEmail || u.email.toLowerCase()===adminEmail)){user=u;setAdminState(true);await loadProducts();renderInventory();await loadOrders();}else if(u) await supabase.auth.signOut();});
})();

