(() => {
  const cfg = window.ARCHIVE_CONFIG || {};
  const sbReady = Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey && window.supabase?.createClient);
  const supabase = sbReady ? window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey) : null;
  const adminEmail = (cfg.adminEmail || '').toLowerCase();
  const phone = (cfg.whatsappNumber || '962787296626').replace(/\D/g, '');
  let products = [], selected = 'All', user = null, previewUrl = null, toastTimer;
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = n => `${Number(n || 0).toFixed(Number(n) % 1 ? 2 : 0)} JOD`;
  const showToast = message => { const t=$('#toast'); t.textContent=message; t.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.classList.remove('show'),2600); };
  const loginHint = message => { $('#setup-hint').textContent=message; };

  function renderProducts() {
    const grid=$('#product-grid'), note=$('#empty-note'), sort=$('#sort')?.value || 'new';
    let list = products.filter(p => selected === 'All' || p.category === selected);
    if (sort === 'low') list.sort((a,b)=>Number(a.price)-Number(b.price));
    if (sort === 'high') list.sort((a,b)=>Number(b.price)-Number(a.price));
    $('#piece-count').textContent=String(products.length).padStart(2,'0');
    grid.innerHTML = list.map((p,i)=>`<article class="product-card"><div class="product-photo">${p.image_url ? `<img src="${esc(p.image_url)}" alt="${esc(p.name)}" loading="lazy">` : `<div class="photo-placeholder"><span>✳</span>PHOTO COMING SOON</div>`}<span class="product-tag">${esc(p.category || 'ARCHIVE')}</span><button class="product-buy" data-order="${esc(p.id)}">ASK TO BUY ↗</button></div><div class="product-info"><span class="product-title">${esc(p.name)}</span><span class="product-price">${money(p.price)}</span><span class="product-meta">${esc(p.size ? `SIZE ${p.size} · ` : '')}${esc(p.category || 'ONE OF ONE')}</span></div></article>`).join('');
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
    const p=products.find(x=>String(x.id)===String(id)); if(!p) return;
    const msg=`Hi! I'm interested in ${p.name}${p.size ? ` (size ${p.size})` : ''} — ${money(p.price)}.`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`,'_blank','noopener');
    const n=$('#bag-count'); n.textContent=String(Number(n.textContent)+1).padStart(2,'0');
  }
  function setAdminState(signedIn) { $('#login-panel').classList.toggle('hidden',signedIn); $('#dashboard').classList.toggle('hidden',!signedIn); }
  function resetForm() { $('#product-form').reset(); $('#edit-id').value=''; $('#save-product').textContent='PUBLISH PIECE ↗'; $('#cancel-edit').classList.add('hidden'); $('#image-preview').classList.add('hidden'); if(previewUrl) URL.revokeObjectURL(previewUrl); previewUrl=null; $('#save-status').textContent=''; }
  function renderInventory() {
    const root=$('#inventory-list'); $('#inventory-count').textContent=products.length;
    root.innerHTML=products.map(p=>`<div class="inventory-item"><div class="inventory-thumb">${p.image_url?`<img src="${esc(p.image_url)}" alt="">`:'NO PHOTO'}</div><div><strong>${esc(p.name)}</strong><small>${esc(p.category)} · ${esc(p.size || 'NO SIZE')} · ${money(p.price)}</small></div><div class="inventory-actions"><button data-edit="${esc(p.id)}">EDIT</button><button data-delete="${esc(p.id)}">DELETE</button></div></div>`).join('') || '<p class="muted">No pieces yet. Add your first one above.</p>';
    root.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>editProduct(b.dataset.edit));
    root.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>deleteProduct(b.dataset.delete));
  }
  function editProduct(id) {
    const p=products.find(x=>String(x.id)===String(id)); if(!p)return;
    $('#edit-id').value=p.id; $('#product-name').value=p.name; $('#product-category').value=p.category; $('#product-size').value=p.size||''; $('#product-price').value=p.price; $('#product-description').value=p.description||''; $('#save-product').textContent='SAVE CHANGES ↗'; $('#cancel-edit').classList.remove('hidden');
    if(p.image_url){ $('#image-preview').innerHTML=`<img src="${esc(p.image_url)}" alt="Current product photo">`; $('#image-preview').classList.remove('hidden'); }
    $('#product-form').scrollIntoView({behavior:'smooth',block:'center'});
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
  $('#login-form').addEventListener('submit', async e=>{
    e.preventDefault(); if(!supabase){loginHint('Connect a Supabase project first. Follow SETUP.md, then refresh this page.');return;}
    const email=$('#admin-email').value.trim().toLowerCase(), password=$('#admin-password').value;
    if(adminEmail && email!==adminEmail){loginHint('This email is not the configured admin account.');return;}
    loginHint('Signing in…');
    const {data,error}=await supabase.auth.signInWithPassword({email,password});
    if(error){loginHint(error.message);return;}
    if(adminEmail && data.user.email.toLowerCase()!==adminEmail){await supabase.auth.signOut();loginHint('This account does not have studio access.');return;}
    user=data.user; setAdminState(true); $('#admin-password').value=''; loginHint(''); await loadProducts();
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
  $('#product-image').addEventListener('change',e=>{const file=e.target.files[0];if(!file)return;if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(file);$('#image-preview').innerHTML=`<img src="${previewUrl}" alt="Photo preview">`;$('#image-preview').classList.remove('hidden');});
  $('#cancel-edit').onclick=resetForm;
  $('#signout').onclick=async()=>{await supabase?.auth.signOut();user=null;setAdminState(false);resetForm();};
  $('#refresh-products').onclick=loadProducts; $('#sort').onchange=renderProducts;
  document.querySelectorAll('.filter').forEach(b=>b.onclick=()=>{selected=b.dataset.category;document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x===b));renderProducts();});
  document.querySelectorAll('.category-card').forEach(a=>a.onclick=()=>{const f=a.dataset.filter;selected=f;document.querySelectorAll('.filter').forEach(x=>x.classList.toggle('active',x.dataset.category===f));});
  document.querySelectorAll('.admin-open').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();$('#admin-dialog').showModal();}));
  $('.dialog-close').onclick=()=>$('#admin-dialog').close(); $('#admin-dialog').addEventListener('click',e=>{if(e.target===$('#admin-dialog'))$('#admin-dialog').close();});
  $('.search-trigger').onclick=()=>{const q=prompt('Search the archive');if(q){const term=q.toLowerCase();const found=products.find(p=>p.name.toLowerCase().includes(term)||p.category.toLowerCase().includes(term));if(found){selected='All';renderProducts();$('#latest').scrollIntoView({behavior:'smooth'});}else showToast('No matching pieces yet.');}};
  if(cfg.adminEmail) $('#admin-email').value=cfg.adminEmail;
  if(!sbReady) loginHint('Supabase is not configured yet. Add the project URL and public anon key to config.js.');
  loadProducts();
  if(supabase) supabase.auth.getSession().then(async({data})=>{const u=data.session?.user;if(u && (!adminEmail || u.email.toLowerCase()===adminEmail)){user=u;setAdminState(true);await loadProducts();}else if(u) await supabase.auth.signOut();});
})();


