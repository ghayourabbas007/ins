// ============================================================
//  FINANCE MODULE — finance.js
//  Covers: Fee Structure, Installment Plans, Late Fee Rules,
//          Challans, Payments, Concessions, Misc Templates,
//          Finance Reports & Dashboard
//  Storage keys: fee_categories, fee_structures,
//    fee_structure_items, installment_plans, late_fee_rules,
//    challan_series, challans, challan_items, payments,
//    concessions, student_concessions, misc_challan_templates
// ============================================================

// ── SEED DEFAULTS ─────────────────────────────────────────────
(function seedFinanceDefaults() {
  if (!DB.get('fee_categories').length) {
    DB.set('fee_categories', [
      { id:1, name:'Tuition Fee',    code:'TUI', is_recurring:true,  is_active:true },
      { id:2, name:'Admission Fee',  code:'ADM', is_recurring:false, is_active:true },
      { id:3, name:'Exam Fee',       code:'EXM', is_recurring:true,  is_active:true },
      { id:4, name:'Library Fee',    code:'LIB', is_recurring:true,  is_active:true },
      { id:5, name:'Lab Fee',        code:'LAB', is_recurring:true,  is_active:true },
      { id:6, name:'Sports Fee',     code:'SPT', is_recurring:true,  is_active:true },
      { id:7, name:'Security Deposit',code:'SEC',is_recurring:false, is_active:true },
    ]);
  }
  if (!DB.get('challan_series').length) {
    DB.set('challan_series', [
      { id:1, prefix:'FEE',  current_seq:0, type:'fee',    is_active:true },
      { id:2, prefix:'MISC', current_seq:0, type:'misc',   is_active:true },
      { id:3, prefix:'MAN',  current_seq:0, type:'manual', is_active:true },
    ]);
  }
  if (!DB.get('concessions').length) {
    DB.set('concessions', [
      { id:1, name:'Merit Scholarship',   type:'percent', value:20, applicable_on:'tuition_only', is_active:true },
      { id:2, name:'Need-based',          type:'percent', value:50, applicable_on:'tuition_only', is_active:true },
      { id:3, name:'Staff Ward',          type:'percent', value:100,applicable_on:'tuition_only', is_active:true },
      { id:4, name:'Hafiz-e-Quran',       type:'flat',    value:5000,applicable_on:'all',         is_active:true },
      { id:5, name:'Sibling Discount',    type:'percent', value:10, applicable_on:'all',          is_active:true },
    ]);
  }
  if (!DB.get('misc_challan_templates').length) {
    DB.set('misc_challan_templates', [
      { id:1, name:'Library Fine',        category_id:4, default_amount:100,  is_amount_fixed:false, is_active:true },
      { id:2, name:'Duplicate Card',      category_id:1, default_amount:500,  is_amount_fixed:true,  is_active:true },
      { id:3, name:'Re-exam Fee',         category_id:3, default_amount:2000, is_amount_fixed:true,  is_active:true },
      { id:4, name:'Certificate Fee',     category_id:1, default_amount:1500, is_amount_fixed:true,  is_active:true },
    ]);
  }
})();

// ── FINANCE HELPERS ───────────────────────────────────────────
function getCategoryName(id) {
  return DB.get('fee_categories').find(c => c.id == id)?.name || '—';
}
function getStudentInfo(id) {
  const s = DB.get('students').find(x => x.id == id);
  if (!s) return { name:'—', roll:'—' };
  const a = DB.get('applications').find(x => x.id === s.application_id);
  return { name: a?.full_name || '—', roll: s.roll_no, phone: a?.phone };
}
function getStructureName(id) {
  return DB.get('fee_structures').find(s => s.id == id)?.name || '—';
}
function nextChallanNo(seriesId) {
  const series = DB.get('challan_series');
  const idx = series.findIndex(s => s.id == seriesId);
  if (idx === -1) return 'GEN-001';
  series[idx].current_seq = (series[idx].current_seq || 0) + 1;
  const no = `${series[idx].prefix}-${new Date().getFullYear()}-${String(series[idx].current_seq).padStart(5,'0')}`;
  DB.set('challan_series', series);
  return no;
}
function getChallanPaymentTotal(challanId) {
  return DB.get('payments')
    .filter(p => p.challan_id == challanId)
    .reduce((s, p) => s + parseFloat(p.amount_paid || 0), 0);
}
function challanStatusBadge(status) {
  const map = {
    unpaid:  'unpaid',
    partial: 'partial',
    paid:    'paid',
    overdue: 'overdue',
    cancelled:'inactive',
    waived:  'review',
  };
  return `<span class="badge-custom ${map[status]||'pending'}">${status}</span>`;
}
function paymentModeBadge(mode) {
  const icons = { cash:'cash-coin', bank_deposit:'bank', online:'globe', cheque:'file-earmark-text', easypaisa:'phone', jazzcash:'phone-vibrate' };
  return `<span style="font-size:11px;display:inline-flex;align-items:center;gap:4px;padding:2px 8px;
    border-radius:20px;background:var(--body-bg);color:var(--text-muted);font-weight:600">
    <i class="bi bi-${icons[mode]||'credit-card'}"></i>${mode?.replace(/_/g,' ')||'—'}</span>`;
}
function pkr(val) {
  return '₨ ' + parseFloat(val||0).toLocaleString('en-PK', { minimumFractionDigits:0, maximumFractionDigits:0 });
}
function updateChallanStatus(challanId) {
  const challans = DB.get('challans');
  const idx = challans.findIndex(c => c.id == challanId);
  if (idx === -1) return;
  const c = challans[idx];
  const paid = getChallanPaymentTotal(challanId);
  const net = parseFloat(c.net_amount || 0);
  const due = new Date(c.due_date);
  const today = new Date();
  if (paid >= net)               c.status = 'paid';
  else if (paid > 0)             c.status = 'partial';
  else if (due < today)          c.status = 'overdue';
  else                           c.status = 'unpaid';
  challans[idx] = c;
  DB.set('challans', challans);
}
function studentOptions(selectedId) {
  return DB.get('students').map(s => {
    const a = DB.get('applications').find(x => x.id === s.application_id);
    return `<option value="${s.id}" ${s.id==selectedId?'selected':''}>${s.roll_no} — ${a?.full_name||'?'}</option>`;
  }).join('');
}
function categoryCheckboxes(selected=[]) {
  return DB.get('fee_categories').filter(c=>c.is_active).map(c=>`
    <div class="col-md-6">
      <div style="display:flex;align-items:center;gap:8px;padding:8px;background:var(--body-bg);border-radius:8px">
        <input type="checkbox" id="cat-${c.id}" value="${c.id}" ${selected.includes(c.id)?'checked':''}
          onchange="recalcStructureTotal()" style="width:16px;height:16px;cursor:pointer">
        <label for="cat-${c.id}" style="flex:1;font-size:13px;font-weight:500;cursor:pointer">${c.name}</label>
        <input type="number" id="amt-${c.id}" placeholder="0" min="0"
          value="${selected.includes(c.id)?'':''}"
          style="width:90px;padding:4px 8px;border:1px solid var(--border);border-radius:6px;font-size:13px"
          oninput="recalcStructureTotal()">
      </div>
    </div>`).join('');
}


// ══════════════════════════════════════════════════════════════
//  1. FEE CATEGORIES (Settings-level)
// ══════════════════════════════════════════════════════════════
window.init_fee_structure = function() {
  document.getElementById('fee-structure-root').innerHTML = `
    <!-- Tab nav -->
    <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
      <div>
        <h5 style="font-weight:800;margin:0">Fee Structure Management</h5>
        <div style="font-size:12px;color:var(--text-muted)">Define fee structures, installment plans & late fee rules</div>
      </div>
    </div>

    <ul class="nav mb-4" id="fee-tabs" style="border-bottom:2px solid var(--border);gap:4px">
      ${['Fee Categories','Fee Structures','Installment Plans','Late Fee Rules','Misc Templates'].map((t,i)=>`
        <li class="nav-item">
          <button class="nav-link ${i===0?'active':''}" id="fee-tab-${i}"
            onclick="switchFeeTab(${i})"
            style="border:none;background:none;padding:8px 16px;font-size:13px;font-weight:600;
              color:var(--text-muted);border-bottom:2px solid transparent;margin-bottom:-2px;cursor:pointer;
              ${i===0?'color:var(--primary);border-bottom-color:var(--primary)':''}">
            ${t}
          </button>
        </li>`).join('')}
    </ul>

    <div id="fee-tab-content"></div>`;

  switchFeeTab(0);
};

window.switchFeeTab = function(idx) {
  document.querySelectorAll('#fee-tabs .nav-link').forEach((b,i) => {
    b.style.color = i===idx ? 'var(--primary)' : 'var(--text-muted)';
    b.style.borderBottomColor = i===idx ? 'var(--primary)' : 'transparent';
  });
  const fns = [renderFeeCategories, renderFeeStructures, renderInstallmentPlans, renderLateFeeRules, renderMiscTemplates];
  if (fns[idx]) fns[idx]();
};

// ── FEE CATEGORIES ────────────────────────────────────────────
function renderFeeCategories() {
  const cats = DB.get('fee_categories');
  document.getElementById('fee-tab-content').innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <span style="font-size:14px;font-weight:700">Fee Categories <span style="color:var(--text-muted);font-weight:400">(${cats.length})</span></span>
      <button class="btn-primary-custom" onclick="openFeeCategoryForm()"><i class="bi bi-plus-lg"></i> Add Category</button>
    </div>
    <div class="card">
      <div style="overflow-x:auto">
        <table class="table-custom">
          <thead><tr><th>#</th><th>Name</th><th>Code</th><th>Type</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${cats.length ? cats.map(c=>`
              <tr>
                <td class="mono" style="color:var(--text-muted)">#${c.id}</td>
                <td style="font-weight:600">${c.name}</td>
                <td><span class="mono" style="background:var(--body-bg);padding:2px 8px;border-radius:6px;font-size:12px">${c.code}</span></td>
                <td>${c.is_recurring
                  ? '<span class="badge-custom review">Recurring</span>'
                  : '<span class="badge-custom pending">One-time</span>'}</td>
                <td>${c.is_active
                  ? '<span class="badge-custom admitted">Active</span>'
                  : '<span class="badge-custom inactive">Inactive</span>'}</td>
                <td><div class="d-flex gap-1">
                  <button class="btn-icon edit" onclick="openFeeCategoryForm(${c.id})"><i class="bi bi-pencil"></i></button>
                  <button class="btn-icon delete" onclick="deleteFeeCategory(${c.id})"><i class="bi bi-trash3"></i></button>
                </div></td>
              </tr>`).join('')
            : `<tr><td colspan="6"><div class="empty-state"><i class="bi bi-tags"></i><p>No categories yet</p></div></td></tr>`}
          </tbody>
        </table>
      </div>
    </div>`;
}

window.openFeeCategoryForm = function(id) {
  const cats = DB.get('fee_categories');
  const c = id ? cats.find(x=>x.id===id) : null;
  openModal(c ? 'Edit Category' : 'Add Fee Category', `
    <div class="row g-3">
      <div class="col-md-8"><label class="form-label-custom">Category Name *</label>
        <input type="text" class="form-control-custom" id="fc-name" value="${c?.name||''}" placeholder="e.g. Tuition Fee"></div>
      <div class="col-md-4"><label class="form-label-custom">Code *</label>
        <input type="text" class="form-control-custom" id="fc-code" value="${c?.code||''}" placeholder="TUI" style="text-transform:uppercase"></div>
      <div class="col-md-6"><label class="form-label-custom">Type</label>
        <select class="form-select-custom" id="fc-recurring">
          <option value="1" ${c?.is_recurring!==false?'selected':''}>Recurring</option>
          <option value="0" ${c?.is_recurring===false?'selected':''}>One-time</option>
        </select></div>
      <div class="col-md-6"><label class="form-label-custom">Status</label>
        <select class="form-select-custom" id="fc-active">
          <option value="1" ${c?.is_active!==false?'selected':''}>Active</option>
          <option value="0" ${c?.is_active===false?'selected':''}>Inactive</option>
        </select></div>
    </div>`, () => {
    const name = document.getElementById('fc-name').value.trim();
    const code = document.getElementById('fc-code').value.trim().toUpperCase();
    if (!name || !code) { showToast('Name and code required','danger'); return false; }
    const record = {
      id: c?.id || DB.nextId('fee_categories'), name, code,
      is_recurring: document.getElementById('fc-recurring').value==='1',
      is_active:    document.getElementById('fc-active').value==='1',
    };
    if (c) { const idx=cats.findIndex(x=>x.id===id); cats[idx]=record; }
    else cats.push(record);
    DB.set('fee_categories', cats);
    showToast(c?'Category updated':'Category added','success');
    renderFeeCategories(); return true;
  });
};

window.deleteFeeCategory = function(id) {
  confirmDelete('Delete this fee category?', ()=>{
    DB.set('fee_categories', DB.get('fee_categories').filter(x=>x.id!==id));
    showToast('Category deleted','danger'); renderFeeCategories();
  });
};

// ── FEE STRUCTURES ────────────────────────────────────────────
function renderFeeStructures() {
  const structures = DB.get('fee_structures');
  document.getElementById('fee-tab-content').innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <span style="font-size:14px;font-weight:700">Fee Structures <span style="color:var(--text-muted);font-weight:400">(${structures.length})</span></span>
      <button class="btn-primary-custom" onclick="openFeeStructureForm()"><i class="bi bi-plus-lg"></i> New Structure</button>
    </div>
    <div class="row g-3">
      ${structures.length ? structures.map(s=>{
        const items = DB.get('fee_structure_items').filter(i=>i.structure_id===s.id);
        const total = items.reduce((sum,i)=>sum+parseFloat(i.amount||0),0);
        const prog  = DB.get('programs').find(p=>p.id==s.program_id);
        const sess  = DB.get('sessions').find(x=>x.id==s.session_id);
        return `
        <div class="col-md-6">
          <div class="card" style="height:100%">
            <div class="card-header-custom">
              <div style="flex:1">
                <div style="font-weight:700;font-size:14px">${s.name}</div>
                <div style="font-size:11px;color:var(--text-muted);margin-top:2px">
                  ${prog?.code||'—'} · ${sess?.name||'—'} · <span style="text-transform:capitalize">${s.payment_type}</span>
                </div>
              </div>
              <span class="badge-custom ${s.is_active?'admitted':'inactive'}">${s.is_active?'Active':'Inactive'}</span>
            </div>
            <div class="card-body-custom">
              <div style="font-size:22px;font-weight:800;color:var(--primary);margin-bottom:8px">${pkr(total)}</div>
              <div style="font-size:12px;color:var(--text-muted);margin-bottom:10px">${items.length} fee item(s) · ${s.installments_count} installment(s)</div>
              <div class="d-flex flex-wrap gap-1 mb-3">
                ${items.map(i=>`<span style="font-size:11px;padding:2px 8px;background:var(--primary-light);color:var(--primary);border-radius:20px;font-weight:600">${getCategoryName(i.category_id)}: ${pkr(i.amount)}</span>`).join('')}
              </div>
              <div class="d-flex gap-2">
                <button class="btn-outline-custom" style="flex:1;font-size:12px" onclick="openFeeStructureForm(${s.id})">
                  <i class="bi bi-pencil"></i> Edit
                </button>
                <button class="btn-outline-custom" style="font-size:12px" onclick="deleteFeeStructure(${s.id})">
                  <i class="bi bi-trash3" style="color:var(--danger)"></i>
                </button>
              </div>
            </div>
          </div>
        </div>`;
      }).join('') : `<div class="col-12"><div class="empty-state"><i class="bi bi-layers"></i><p>No fee structures defined</p></div></div>`}
    </div>`;
}

window.openFeeStructureForm = function(id) {
  const structures = DB.get('fee_structures');
  const s = id ? structures.find(x=>x.id===id) : null;
  const items = id ? DB.get('fee_structure_items').filter(i=>i.structure_id===id) : [];
  const selectedCatIds = items.map(i=>i.category_id);
  const cats = DB.get('fee_categories').filter(c=>c.is_active);

  const body = `
    <div class="row g-3">
      <div class="col-md-12"><label class="form-label-custom">Structure Name *</label>
        <input type="text" class="form-control-custom" id="fs-name" value="${s?.name||''}" placeholder="e.g. BCS Spring 2025 - Monthly Plan"></div>
      <div class="col-md-6"><label class="form-label-custom">Program *</label>
        <select class="form-select-custom" id="fs-program">
          <option value="">Select program…</option>${programOptions(s?.program_id)}</select></div>
      <div class="col-md-6"><label class="form-label-custom">Session</label>
        <select class="form-select-custom" id="fs-session">
          <option value="">All Sessions</option>${sessionOptions(s?.session_id)}</select></div>
      <div class="col-md-6"><label class="form-label-custom">Payment Type *</label>
        <select class="form-select-custom" id="fs-type">
          ${['monthly','semester','quarterly','annual','one_time','installment'].map(t=>
            `<option value="${t}" ${s?.payment_type===t?'selected':''}>${t.replace('_',' ')}</option>`).join('')}
        </select></div>
      <div class="col-md-6"><label class="form-label-custom">No. of Installments</label>
        <input type="number" class="form-control-custom" id="fs-inst" value="${s?.installments_count||1}" min="1" max="48"></div>
      <div class="col-md-6"><label class="form-label-custom">Status</label>
        <select class="form-select-custom" id="fs-active">
          <option value="1" ${s?.is_active!==false?'selected':''}>Active</option>
          <option value="0" ${s?.is_active===false?'selected':''}>Inactive</option>
        </select></div>
    </div>
    <hr style="margin:20px 0;border-color:var(--border)">
    <div style="font-size:13px;font-weight:700;margin-bottom:12px">Fee Items <span style="color:var(--text-muted);font-weight:400">— check and enter amounts</span></div>
    <div class="row g-2">
      ${cats.map(c=>`
        <div class="col-md-6">
          <div style="display:flex;align-items:center;gap:8px;padding:10px;background:var(--body-bg);border-radius:8px;border:1px solid var(--border)">
            <input type="checkbox" id="fcat-${c.id}" value="${c.id}"
              ${selectedCatIds.includes(c.id)?'checked':''}
              onchange="recalcTotal()" style="width:16px;height:16px;cursor:pointer;flex-shrink:0">
            <label for="fcat-${c.id}" style="flex:1;font-size:13px;font-weight:500;cursor:pointer">${c.name}</label>
            <span style="font-size:11px;color:var(--text-muted)">₨</span>
            <input type="number" id="famt-${c.id}" placeholder="0" min="0"
              value="${items.find(i=>i.category_id===c.id)?.amount||''}"
              style="width:90px;padding:5px 8px;border:1px solid var(--border);border-radius:6px;font-size:13px;text-align:right"
              oninput="recalcTotal()">
          </div>
        </div>`).join('')}
    </div>
    <div style="margin-top:16px;padding:12px 16px;background:var(--primary-light);border-radius:8px;display:flex;justify-content:space-between;align-items:center">
      <span style="font-size:13px;font-weight:600;color:var(--primary)">Total Structure Amount</span>
      <span id="fs-total" style="font-size:20px;font-weight:800;color:var(--primary)">${pkr(items.reduce((s,i)=>s+parseFloat(i.amount||0),0))}</span>
    </div>`;

  openModal(s ? 'Edit Fee Structure' : 'New Fee Structure', body, () => {
    const name    = document.getElementById('fs-name').value.trim();
    const program = document.getElementById('fs-program').value;
    if (!name)    { showToast('Structure name required','danger'); return false; }
    if (!program) { showToast('Please select a program','danger'); return false; }

    const record = {
      id: s?.id || DB.nextId('fee_structures'), name,
      program_id: parseInt(program),
      session_id: document.getElementById('fs-session').value ? parseInt(document.getElementById('fs-session').value) : null,
      payment_type: document.getElementById('fs-type').value,
      installments_count: parseInt(document.getElementById('fs-inst').value)||1,
      is_active: document.getElementById('fs-active').value==='1',
      created_at: s?.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    if (s) { const idx=structures.findIndex(x=>x.id===id); structures[idx]=record; }
    else structures.push(record);
    DB.set('fee_structures', structures);

    // Save fee items
    let allItems = DB.get('fee_structure_items').filter(i=>i.structure_id!==record.id);
    DB.get('fee_categories').filter(c=>c.is_active).forEach(c=>{
      const cb = document.getElementById(`fcat-${c.id}`);
      const amt = parseFloat(document.getElementById(`famt-${c.id}`)?.value)||0;
      if (cb?.checked && amt > 0) {
        allItems.push({ id:Date.now()+c.id, structure_id:record.id, category_id:c.id, amount:amt, is_mandatory:true });
      }
    });
    DB.set('fee_structure_items', allItems);
    showToast(s?'Structure updated':'Structure created','success');
    renderFeeStructures(); return true;
  });
};

window.recalcTotal = function() {
  let total = 0;
  DB.get('fee_categories').filter(c=>c.is_active).forEach(c=>{
    const cb = document.getElementById(`fcat-${c.id}`);
    if (cb?.checked) total += parseFloat(document.getElementById(`famt-${c.id}`)?.value)||0;
  });
  const el = document.getElementById('fs-total');
  if (el) el.textContent = pkr(total);
};

window.deleteFeeStructure = function(id) {
  confirmDelete('Delete this fee structure and all its items?', ()=>{
    DB.set('fee_structures', DB.get('fee_structures').filter(x=>x.id!==id));
    DB.set('fee_structure_items', DB.get('fee_structure_items').filter(i=>i.structure_id!==id));
    DB.set('installment_plans', DB.get('installment_plans').filter(i=>i.structure_id!==id));
    showToast('Structure deleted','danger'); renderFeeStructures();
  });
};

// ── INSTALLMENT PLANS ─────────────────────────────────────────
function renderInstallmentPlans() {
  const structures = DB.get('fee_structures');
  const plans = DB.get('installment_plans');
  document.getElementById('fee-tab-content').innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <span style="font-size:14px;font-weight:700">Installment Plans</span>
      <button class="btn-primary-custom" onclick="openInstallmentForm()"><i class="bi bi-plus-lg"></i> Add Plan</button>
    </div>
    ${structures.map(s=>{
      const sPlans = plans.filter(p=>p.structure_id===s.id);
      if (!sPlans.length) return '';
      const total = sPlans.reduce((sum,p)=>sum+parseFloat(p.amount||0),0);
      return `
        <div class="card mb-3">
          <div class="card-header-custom">
            <i class="bi bi-calendar-range" style="color:var(--primary)"></i>
            <span class="card-title">${s.name}</span>
            <span style="font-size:12px;color:var(--text-muted);margin-left:auto">Total: ${pkr(total)}</span>
          </div>
          <div style="overflow-x:auto">
            <table class="table-custom">
              <thead><tr><th>No.</th><th>Label</th><th>Amount</th><th>Due Month</th><th>Due Day</th><th>Actions</th></tr></thead>
              <tbody>
                ${sPlans.sort((a,b)=>a.installment_no-b.installment_no).map(p=>`
                  <tr>
                    <td class="mono">#${p.installment_no}</td>
                    <td style="font-weight:600">${p.label}</td>
                    <td style="font-weight:700;color:var(--primary)">${pkr(p.amount)}</td>
                    <td>${['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][p.due_month]||p.due_month}</td>
                    <td>${p.due_day || '—'}</td>
                    <td><div class="d-flex gap-1">
                      <button class="btn-icon edit" onclick="openInstallmentForm(${p.id})"><i class="bi bi-pencil"></i></button>
                      <button class="btn-icon delete" onclick="deleteInstallment(${p.id})"><i class="bi bi-trash3"></i></button>
                    </div></td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>`;
    }).join('') || `<div class="empty-state"><i class="bi bi-calendar-range"></i><p>No installment plans yet. Add a fee structure first.</p></div>`}`;
}

window.openInstallmentForm = function(id) {
  const plans = DB.get('installment_plans');
  const p = id ? plans.find(x=>x.id===id) : null;
  const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  openModal(p?'Edit Installment':'Add Installment Plan', `
    <div class="row g-3">
      <div class="col-md-12"><label class="form-label-custom">Fee Structure *</label>
        <select class="form-select-custom" id="ip-struct">
          <option value="">Select…</option>
          ${DB.get('fee_structures').map(s=>`<option value="${s.id}" ${s.id==p?.structure_id?'selected':''}>${s.name}</option>`).join('')}
        </select></div>
      <div class="col-md-6"><label class="form-label-custom">Installment No *</label>
        <input type="number" class="form-control-custom" id="ip-no" value="${p?.installment_no||''}" min="1" placeholder="1"></div>
      <div class="col-md-6"><label class="form-label-custom">Label *</label>
        <input type="text" class="form-control-custom" id="ip-label" value="${p?.label||''}" placeholder="e.g. 1st Installment / January"></div>
      <div class="col-md-4"><label class="form-label-custom">Amount (₨) *</label>
        <input type="number" class="form-control-custom" id="ip-amt" value="${p?.amount||''}" min="0" placeholder="0"></div>
      <div class="col-md-4"><label class="form-label-custom">Due Month</label>
        <select class="form-select-custom" id="ip-month">
          <option value="">—</option>
          ${months.map((m,i)=>`<option value="${i+1}" ${p?.due_month==i+1?'selected':''}>${m}</option>`).join('')}
        </select></div>
      <div class="col-md-4"><label class="form-label-custom">Due Day</label>
        <input type="number" class="form-control-custom" id="ip-day" value="${p?.due_day||''}" min="1" max="31" placeholder="10"></div>
    </div>`, ()=>{
    const struct = document.getElementById('ip-struct').value;
    const label  = document.getElementById('ip-label').value.trim();
    const amt    = parseFloat(document.getElementById('ip-amt').value);
    if (!struct || !label || isNaN(amt)) { showToast('Fill all required fields','danger'); return false; }
    const record = {
      id: p?.id || DB.nextId('installment_plans'),
      structure_id: parseInt(struct),
      installment_no: parseInt(document.getElementById('ip-no').value)||1,
      label, amount: amt,
      due_month: parseInt(document.getElementById('ip-month').value)||null,
      due_day:   parseInt(document.getElementById('ip-day').value)||null,
    };
    if (p) { const idx=plans.findIndex(x=>x.id===id); plans[idx]=record; }
    else plans.push(record);
    DB.set('installment_plans', plans);
    showToast(p?'Plan updated':'Plan added','success');
    renderInstallmentPlans(); return true;
  });
};

window.deleteInstallment = function(id) {
  confirmDelete('Delete this installment?', ()=>{
    DB.set('installment_plans', DB.get('installment_plans').filter(x=>x.id!==id));
    showToast('Installment deleted','danger'); renderInstallmentPlans();
  });
};

// ── LATE FEE RULES ────────────────────────────────────────────
function renderLateFeeRules() {
  const rules = DB.get('late_fee_rules');
  document.getElementById('fee-tab-content').innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <span style="font-size:14px;font-weight:700">Late Fee Rules <span style="color:var(--text-muted);font-weight:400">(${rules.length})</span></span>
      <button class="btn-primary-custom" onclick="openLateFeeForm()"><i class="bi bi-plus-lg"></i> Add Rule</button>
    </div>
    <div class="card">
      <div style="overflow-x:auto">
        <table class="table-custom">
          <thead><tr><th>Structure</th><th>Category</th><th>Grace Days</th><th>Fine Type</th><th>Fine Value</th><th>Max Days</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${rules.length ? rules.map(r=>`
              <tr>
                <td style="font-size:13px;font-weight:600">${getStructureName(r.structure_id)}</td>
                <td>${r.category_id ? getCategoryName(r.category_id) : '<span style="color:var(--text-muted)">All</span>'}</td>
                <td>${r.grace_days} days</td>
                <td><span class="mono" style="font-size:12px">${r.fine_type}</span></td>
                <td style="font-weight:700;color:var(--danger)">${r.fine_type.includes('percent') ? r.fine_value+'%' : pkr(r.fine_value)}</td>
                <td>${r.max_fine_days ? r.max_fine_days+' days' : '∞ No cap'}</td>
                <td>${r.is_active?'<span class="badge-custom admitted">Active</span>':'<span class="badge-custom inactive">Inactive</span>'}</td>
                <td><div class="d-flex gap-1">
                  <button class="btn-icon edit" onclick="openLateFeeForm(${r.id})"><i class="bi bi-pencil"></i></button>
                  <button class="btn-icon delete" onclick="deleteLateFee(${r.id})"><i class="bi bi-trash3"></i></button>
                </div></td>
              </tr>`).join('')
            : `<tr><td colspan="8"><div class="empty-state"><i class="bi bi-exclamation-triangle"></i><p>No late fee rules defined</p></div></td></tr>`}
          </tbody>
        </table>
      </div>
    </div>`;
}

window.openLateFeeForm = function(id) {
  const rules = DB.get('late_fee_rules');
  const r = id ? rules.find(x=>x.id===id) : null;
  openModal(r?'Edit Late Fee Rule':'Add Late Fee Rule', `
    <div class="row g-3">
      <div class="col-md-6"><label class="form-label-custom">Fee Structure *</label>
        <select class="form-select-custom" id="lf-struct">
          <option value="">Select…</option>
          ${DB.get('fee_structures').map(s=>`<option value="${s.id}" ${s.id==r?.structure_id?'selected':''}>${s.name}</option>`).join('')}
        </select></div>
      <div class="col-md-6"><label class="form-label-custom">Fee Category (optional)</label>
        <select class="form-select-custom" id="lf-cat">
          <option value="">Apply to all</option>
          ${DB.get('fee_categories').map(c=>`<option value="${c.id}" ${c.id==r?.category_id?'selected':''}>${c.name}</option>`).join('')}
        </select></div>
      <div class="col-md-4"><label class="form-label-custom">Grace Days</label>
        <input type="number" class="form-control-custom" id="lf-grace" value="${r?.grace_days||0}" min="0" placeholder="0"></div>
      <div class="col-md-4"><label class="form-label-custom">Fine Type *</label>
        <select class="form-select-custom" id="lf-type">
          ${['flat','percent','per_day_flat','per_day_percent'].map(t=>`<option value="${t}" ${r?.fine_type===t?'selected':''}>${t.replace(/_/g,' ')}</option>`).join('')}
        </select></div>
      <div class="col-md-4"><label class="form-label-custom">Fine Value *</label>
        <input type="number" class="form-control-custom" id="lf-val" value="${r?.fine_value||''}" min="0" placeholder="e.g. 100 or 5%"></div>
      <div class="col-md-6"><label class="form-label-custom">Max Fine Days (blank = no cap)</label>
        <input type="number" class="form-control-custom" id="lf-max" value="${r?.max_fine_days||''}" min="0"></div>
      <div class="col-md-6"><label class="form-label-custom">Status</label>
        <select class="form-select-custom" id="lf-active">
          <option value="1" ${r?.is_active!==false?'selected':''}>Active</option>
          <option value="0" ${r?.is_active===false?'selected':''}>Inactive</option>
        </select></div>
    </div>`, ()=>{
    const struct = document.getElementById('lf-struct').value;
    const val    = parseFloat(document.getElementById('lf-val').value);
    if (!struct || isNaN(val)) { showToast('Fill required fields','danger'); return false; }
    const record = {
      id: r?.id || DB.nextId('late_fee_rules'),
      structure_id: parseInt(struct),
      category_id:  document.getElementById('lf-cat').value ? parseInt(document.getElementById('lf-cat').value) : null,
      grace_days:   parseInt(document.getElementById('lf-grace').value)||0,
      fine_type:    document.getElementById('lf-type').value,
      fine_value:   val,
      max_fine_days:document.getElementById('lf-max').value ? parseInt(document.getElementById('lf-max').value) : null,
      is_active:    document.getElementById('lf-active').value==='1',
    };
    if (r) { const idx=rules.findIndex(x=>x.id===id); rules[idx]=record; }
    else rules.push(record);
    DB.set('late_fee_rules', rules);
    showToast(r?'Rule updated':'Rule added','success');
    renderLateFeeRules(); return true;
  });
};

window.deleteLateFee = function(id) {
  confirmDelete('Delete this late fee rule?', ()=>{
    DB.set('late_fee_rules', DB.get('late_fee_rules').filter(x=>x.id!==id));
    showToast('Rule deleted','danger'); renderLateFeeRules();
  });
};

// ── MISC CHALLAN TEMPLATES ────────────────────────────────────
function renderMiscTemplates() {
  const templates = DB.get('misc_challan_templates');
  document.getElementById('fee-tab-content').innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <span style="font-size:14px;font-weight:700">Misc Challan Templates <span style="color:var(--text-muted);font-weight:400">(${templates.length})</span></span>
      <button class="btn-primary-custom" onclick="openMiscTemplateForm()"><i class="bi bi-plus-lg"></i> Add Template</button>
    </div>
    <div class="card">
      <div style="overflow-x:auto">
        <table class="table-custom">
          <thead><tr><th>#</th><th>Template Name</th><th>Category</th><th>Default Amount</th><th>Fixed?</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${templates.length ? templates.map(t=>`
              <tr>
                <td class="mono" style="color:var(--text-muted)">#${t.id}</td>
                <td style="font-weight:600">${t.name}</td>
                <td>${getCategoryName(t.category_id)}</td>
                <td style="font-weight:700">${pkr(t.default_amount)}</td>
                <td>${t.is_amount_fixed?'<span class="badge-custom admitted">Fixed</span>':'<span class="badge-custom review">Editable</span>'}</td>
                <td>${t.is_active?'<span class="badge-custom admitted">Active</span>':'<span class="badge-custom inactive">Inactive</span>'}</td>
                <td><div class="d-flex gap-1">
                  <button class="btn-icon edit" onclick="openMiscTemplateForm(${t.id})"><i class="bi bi-pencil"></i></button>
                  <button class="btn-icon delete" onclick="deleteMiscTemplate(${t.id})"><i class="bi bi-trash3"></i></button>
                </div></td>
              </tr>`).join('')
            : `<tr><td colspan="7"><div class="empty-state"><i class="bi bi-receipt"></i><p>No misc templates yet</p></div></td></tr>`}
          </tbody>
        </table>
      </div>
    </div>`;
}

window.openMiscTemplateForm = function(id) {
  const templates = DB.get('misc_challan_templates');
  const t = id ? templates.find(x=>x.id===id) : null;
  openModal(t?'Edit Template':'Add Misc Template',`
    <div class="row g-3">
      <div class="col-md-12"><label class="form-label-custom">Template Name *</label>
        <input type="text" class="form-control-custom" id="mt-name" value="${t?.name||''}" placeholder="e.g. Library Fine"></div>
      <div class="col-md-6"><label class="form-label-custom">Fee Category *</label>
        <select class="form-select-custom" id="mt-cat">
          <option value="">Select…</option>
          ${DB.get('fee_categories').map(c=>`<option value="${c.id}" ${c.id==t?.category_id?'selected':''}>${c.name}</option>`).join('')}
        </select></div>
      <div class="col-md-6"><label class="form-label-custom">Default Amount (₨)</label>
        <input type="number" class="form-control-custom" id="mt-amt" value="${t?.default_amount||''}" min="0"></div>
      <div class="col-md-6"><label class="form-label-custom">Amount Fixed?</label>
        <select class="form-select-custom" id="mt-fixed">
          <option value="0" ${!t?.is_amount_fixed?'selected':''}>No — officer can change</option>
          <option value="1" ${t?.is_amount_fixed?'selected':''}>Yes — fixed amount</option>
        </select></div>
      <div class="col-md-6"><label class="form-label-custom">Status</label>
        <select class="form-select-custom" id="mt-active">
          <option value="1" ${t?.is_active!==false?'selected':''}>Active</option>
          <option value="0" ${t?.is_active===false?'selected':''}>Inactive</option>
        </select></div>
    </div>`, ()=>{
    const name = document.getElementById('mt-name').value.trim();
    const cat  = document.getElementById('mt-cat').value;
    if (!name||!cat) { showToast('Name and category required','danger'); return false; }
    const record = { id:t?.id||DB.nextId('misc_challan_templates'), name,
      category_id:parseInt(cat), default_amount:parseFloat(document.getElementById('mt-amt').value)||0,
      is_amount_fixed:document.getElementById('mt-fixed').value==='1',
      is_active:document.getElementById('mt-active').value==='1' };
    if (t) { const idx=templates.findIndex(x=>x.id===id); templates[idx]=record; }
    else templates.push(record);
    DB.set('misc_challan_templates', templates);
    showToast(t?'Template updated':'Template added','success');
    renderMiscTemplates(); return true;
  });
};

window.deleteMiscTemplate = function(id) {
  confirmDelete('Delete this template?',()=>{
    DB.set('misc_challan_templates',DB.get('misc_challan_templates').filter(x=>x.id!==id));
    showToast('Template deleted','danger'); renderMiscTemplates();
  });
};


// ══════════════════════════════════════════════════════════════
//  2. CHALLANS MODULE
// ══════════════════════════════════════════════════════════════
let chalState = { search:'', status:'', type:'', student:'', program:'', session:'',
  dateFrom:'', dateTo:'', page:1, perPage:15 };

window.init_challans = function() {
  document.getElementById('challans-root').innerHTML = `
    <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
      <div>
        <h5 style="font-weight:800;margin:0">Challans</h5>
        <div style="font-size:12px;color:var(--text-muted)">Fee challans — system, manual & misc</div>
      </div>
      <div class="d-flex gap-2 flex-wrap">
        <button class="btn-outline-custom" onclick="openMiscChallanWizard()">
          <i class="bi bi-receipt"></i> Misc Challan
        </button>
        <button class="btn-outline-custom" onclick="openManualChallanForm()">
          <i class="bi bi-pencil-square"></i> Manual Challan
        </button>
        <button class="btn-primary-custom" onclick="openSystemChallanForm()">
          <i class="bi bi-plus-lg"></i> Generate Challan
        </button>
      </div>
    </div>

    <!-- Status summary bar -->
    <div class="row g-2 mb-3" id="chal-summary-bar"></div>

    <!-- Filters -->
    <div class="card mb-3">
      <div class="card-body-custom">
        <div class="row g-2 align-items-end">
          <div class="col-sm-6 col-lg-3">
            <label class="form-label-custom">Search</label>
            <div class="search-wrap"><i class="bi bi-search"></i>
              <input type="text" class="form-control-custom" id="chal-search"
                placeholder="Challan no, roll no, name…" oninput="chalFilterChange()">
            </div>
          </div>
          <div class="col-sm-6 col-lg-2">
            <label class="form-label-custom">Status</label>
            <select class="form-select-custom" id="chal-status" onchange="chalFilterChange()">
              <option value="">All Statuses</option>
              <option value="unpaid">Unpaid</option>
              <option value="partial">Partial</option>
              <option value="paid">Paid</option>
              <option value="overdue">Overdue</option>
              <option value="cancelled">Cancelled</option>
              <option value="waived">Waived</option>
            </select>
          </div>
          <div class="col-sm-6 col-lg-2">
            <label class="form-label-custom">Type</label>
            <select class="form-select-custom" id="chal-type" onchange="chalFilterChange()">
              <option value="">All Types</option>
              <option value="system">System</option>
              <option value="manual">Manual</option>
              <option value="misc">Misc</option>
            </select>
          </div>
          <div class="col-sm-6 col-lg-2">
            <label class="form-label-custom">Program</label>
            <select class="form-select-custom" id="chal-program" onchange="chalFilterChange()">
              <option value="">All Programs</option>
              ${DB.get('programs').map(p=>`<option value="${p.id}">${p.code}</option>`).join('')}
            </select>
          </div>
          <div class="col-sm-6 col-lg-2">
            <label class="form-label-custom">Session</label>
            <select class="form-select-custom" id="chal-session" onchange="chalFilterChange()">
              <option value="">All Sessions</option>
              ${DB.get('sessions').map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}
            </select>
          </div>
          <div class="col-sm-6 col-lg-2">
            <label class="form-label-custom">Due From</label>
            <input type="date" class="form-control-custom" id="chal-from" onchange="chalFilterChange()">
          </div>
          <div class="col-sm-6 col-lg-2">
            <label class="form-label-custom">Due To</label>
            <input type="date" class="form-control-custom" id="chal-to" onchange="chalFilterChange()">
          </div>
          <div class="col-auto">
            <button class="btn-outline-custom" onclick="clearChalFilters()"><i class="bi bi-x-circle"></i> Clear</button>
          </div>
          <div class="col-auto">
            <button class="btn-outline-custom" onclick="exportChallansCSV()"><i class="bi bi-download"></i> CSV</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Table -->
    <div class="card">
      <div class="card-header-custom">
        <i class="bi bi-receipt" style="color:var(--primary);font-size:17px"></i>
        <span class="card-title">Challan List</span>
        <span id="chal-count" style="font-size:12px;color:var(--text-muted);margin-left:4px"></span>
        <div class="ms-auto d-flex gap-2 align-items-center">
          <span style="font-size:12px;color:var(--text-muted)">Total Net:</span>
          <span id="chal-total-net" style="font-size:14px;font-weight:800;color:var(--primary)"></span>
        </div>
      </div>
      <div style="overflow-x:auto">
        <table class="table-custom">
          <thead>
            <tr>
              <th>Challan No</th><th>Student</th><th>Program</th>
              <th>Type</th><th>Gross</th><th>Discount</th><th>Fine</th>
              <th>Net</th><th>Paid</th><th>Due Date</th><th>Status</th><th>Actions</th>
            </tr>
          </thead>
          <tbody id="chal-table-body"></tbody>
        </table>
      </div>
      <div class="card-body-custom" id="chal-pagination" style="padding-top:12px;border-top:1px solid var(--border)"></div>
    </div>`;

  renderChallanSummaryBar();
  renderChallansTable();
};

function renderChallanSummaryBar() {
  const challans = DB.get('challans');
  const statuses = ['unpaid','partial','paid','overdue','cancelled','waived'];
  const colors = { unpaid:'#fee2e2;color:#991b1b', partial:'#ffedd5;color:#9a3412',
    paid:'#d1fae5;color:#065f46', overdue:'#fef3c7;color:#92400e',
    cancelled:'#f1f5f9;color:#64748b', waived:'#dbeafe;color:#1e40af' };
  const bar = document.getElementById('chal-summary-bar');
  if (!bar) return;
  bar.innerHTML = statuses.map(s=>{
    const items = challans.filter(c=>c.status===s);
    const total = items.reduce((sum,c)=>sum+parseFloat(c.net_amount||0),0);
    const [bg,col] = (colors[s]||'#f1f5f9;color:#64748b').split(';color:');
    return `<div class="col-6 col-sm-4 col-lg-2">
      <div style="padding:12px;border-radius:10px;background:${bg.replace('background:','')};cursor:pointer"
        onclick="setChalStatusFilter('${s}')">
        <div style="font-size:11px;font-weight:700;text-transform:capitalize;color:${col};margin-bottom:4px">${s}</div>
        <div style="font-size:18px;font-weight:800;color:${col}">${items.length}</div>
        <div style="font-size:11px;color:${col};opacity:.8">${pkr(total)}</div>
      </div>
    </div>`;
  }).join('');
}

function setChalStatusFilter(s) {
  chalState.status = s; chalState.page = 1;
  const sel = document.getElementById('chal-status'); if (sel) sel.value = s;
  renderChallansTable();
}

function chalFilterChange() {
  chalState.search  = document.getElementById('chal-search')?.value || '';
  chalState.status  = document.getElementById('chal-status')?.value || '';
  chalState.type    = document.getElementById('chal-type')?.value || '';
  chalState.program = document.getElementById('chal-program')?.value || '';
  chalState.session = document.getElementById('chal-session')?.value || '';
  chalState.dateFrom= document.getElementById('chal-from')?.value || '';
  chalState.dateTo  = document.getElementById('chal-to')?.value || '';
  chalState.page    = 1;
  renderChallansTable();
}

function clearChalFilters() {
  chalState = { search:'', status:'', type:'', student:'', program:'', session:'', dateFrom:'', dateTo:'', page:1, perPage:15 };
  ['chal-search','chal-status','chal-type','chal-program','chal-session','chal-from','chal-to']
    .forEach(id=>{ const e=document.getElementById(id); if(e) e.value=''; });
  renderChallanSummaryBar();
  renderChallansTable();
}

function renderChallansTable() {
  let data = DB.get('challans');
  const students = DB.get('students');
  const applications = DB.get('applications');

  // Update overdue status
  const today = new Date(); today.setHours(0,0,0,0);
  data.forEach((c,i)=>{
    if (c.status==='unpaid' && new Date(c.due_date)<today) data[i].status='overdue';
  });
  DB.set('challans', data);

  // Filter
  const q = (chalState.search||'').toLowerCase();
  if (q) data = data.filter(c=>{
    const si = getStudentInfo(c.student_id);
    return (c.challan_no||'').toLowerCase().includes(q) ||
           (si.roll||'').toLowerCase().includes(q) ||
           (si.name||'').toLowerCase().includes(q);
  });
  if (chalState.status)  data = data.filter(c=>c.status===chalState.status);
  if (chalState.type)    data = data.filter(c=>c.type===chalState.type);
  if (chalState.dateFrom)data = data.filter(c=>c.due_date>=chalState.dateFrom);
  if (chalState.dateTo)  data = data.filter(c=>c.due_date<=chalState.dateTo);
  if (chalState.program) {
    const progStudents = students.filter(s=>s.program_id==chalState.program).map(s=>s.id);
    data = data.filter(c=>progStudents.includes(c.student_id));
  }
  if (chalState.session) {
    const sessStudents = students.filter(s=>s.session_id==chalState.session).map(s=>s.id);
    data = data.filter(c=>sessStudents.includes(c.student_id));
  }
  data = [...data].sort((a,b)=>b.id-a.id);

  const total = data.length;
  const totalNet = data.reduce((s,c)=>s+parseFloat(c.net_amount||0),0);
  const el = document.getElementById('chal-count'); if (el) el.textContent=`(${total})`;
  const tn = document.getElementById('chal-total-net'); if (tn) tn.textContent=pkr(totalNet);

  const { page, perPage } = chalState;
  const sliced = data.slice((page-1)*perPage, page*perPage);

  const tbody = document.getElementById('chal-table-body');
  if (!tbody) return;

  tbody.innerHTML = sliced.length ? sliced.map(c=>{
    const si = getStudentInfo(c.student_id);
    const stu = students.find(x=>x.id==c.student_id);
    const prog = stu ? DB.get('programs').find(p=>p.id==stu.program_id) : null;
    const paid = getChallanPaymentTotal(c.id);
    const remaining = parseFloat(c.net_amount||0) - paid;
    return `<tr>
      <td>
        <div class="mono" style="font-weight:700;font-size:12px;color:var(--primary)">${c.challan_no}</div>
        <div style="font-size:10px;color:var(--text-muted)">${c.type}</div>
      </td>
      <td>
        <div style="font-weight:600;font-size:13px">${si.name}</div>
        <div class="mono" style="font-size:11px;color:var(--primary)">${si.roll}</div>
      </td>
      <td style="font-size:12px">${prog?.code||'—'}</td>
      <td><span style="font-size:11px;padding:2px 7px;border-radius:20px;background:var(--body-bg);font-weight:600">${c.type}</span></td>
      <td style="font-weight:600">${pkr(c.gross_amount)}</td>
      <td style="color:var(--success);font-size:12px">${c.discount>0?'-'+pkr(c.discount):'—'}</td>
      <td style="color:var(--danger);font-size:12px">${c.fine_amount>0?'+'+pkr(c.fine_amount):'—'}</td>
      <td style="font-weight:800;font-size:13px">${pkr(c.net_amount)}</td>
      <td>
        <div style="font-size:12px;color:var(--success);font-weight:600">${pkr(paid)}</div>
        ${remaining>0?`<div style="font-size:10px;color:var(--danger)">rem: ${pkr(remaining)}</div>`:''}
      </td>
      <td style="font-size:12px;white-space:nowrap;${new Date(c.due_date)<today&&c.status!=='paid'?'color:var(--danger);font-weight:700':''}">${fmtDate(c.due_date)}</td>
      <td>${challanStatusBadge(c.status)}</td>
      <td>
        <div class="d-flex gap-1">
          <button class="btn-icon view"  title="View / Print" onclick="viewChallan(${c.id})"><i class="bi bi-eye"></i></button>
          <button class="btn-icon"       title="Record Payment"
            onclick="openPaymentForm(${c.id})"
            style="background:#d1fae5;color:#065f46" ${c.status==='paid'||c.status==='cancelled'?'disabled':''}>
            <i class="bi bi-cash-coin"></i></button>
          <button class="btn-icon edit"  title="Edit" onclick="openChallanEditForm(${c.id})"><i class="bi bi-pencil"></i></button>
          <button class="btn-icon delete" title="Delete" onclick="deleteChallan(${c.id})"><i class="bi bi-trash3"></i></button>
        </div>
      </td>
    </tr>`;
  }).join('')
  : `<tr><td colspan="12"><div class="empty-state"><i class="bi bi-receipt"></i><p>No challans found</p></div></td></tr>`;

  const pag = document.getElementById('chal-pagination');
  if (pag) pag.innerHTML = buildPagination(total, page, perPage, 'goChalPage');
}

window.goChalPage = function(p) { chalState.page=p; renderChallansTable(); };

// ── GENERATE SYSTEM CHALLAN ───────────────────────────────────
window.openSystemChallanForm = function() {
  const structures = DB.get('fee_structures').filter(s=>s.is_active);
  openModal('Generate System Challan', `
    <div class="row g-3">
      <div class="col-md-6"><label class="form-label-custom">Student *</label>
        <select class="form-select-custom" id="sc-student" onchange="loadStructuresForStudent()">
          <option value="">Select student…</option>${studentOptions()}</select></div>
      <div class="col-md-6"><label class="form-label-custom">Fee Structure *</label>
        <select class="form-select-custom" id="sc-struct" onchange="loadInstallmentsForStruct()">
          <option value="">Select structure…</option>
          ${structures.map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}
        </select></div>
      <div class="col-md-6"><label class="form-label-custom">Installment (optional)</label>
        <select class="form-select-custom" id="sc-inst">
          <option value="">Full / Not installment-based</option>
        </select></div>
      <div class="col-md-6"><label class="form-label-custom">Due Date *</label>
        <input type="date" class="form-control-custom" id="sc-due" value="${new Date().toISOString().slice(0,10)}"></div>
      <div class="col-md-4"><label class="form-label-custom">Discount (₨)</label>
        <input type="number" class="form-control-custom" id="sc-discount" value="0" min="0" oninput="recalcChallanNet()"></div>
      <div class="col-md-4"><label class="form-label-custom">Fine / Late Fee (₨)</label>
        <input type="number" class="form-control-custom" id="sc-fine" value="0" min="0" oninput="recalcChallanNet()"></div>
      <div class="col-md-4"><label class="form-label-custom">Challan Series</label>
        <select class="form-select-custom" id="sc-series">
          ${DB.get('challan_series').filter(s=>s.is_active).map(s=>
            `<option value="${s.id}" ${s.type==='fee'?'selected':''}>${s.prefix} (${s.type})</option>`).join('')}
        </select></div>
      <div class="col-12">
        <div style="background:var(--body-bg);border-radius:10px;padding:14px" id="sc-items-preview">
          <div style="color:var(--text-muted);font-size:13px">Select a fee structure to preview items…</div>
        </div>
      </div>
      <div class="col-12">
        <div style="padding:12px 16px;background:var(--primary-light);border-radius:8px;display:flex;justify-content:space-between">
          <span style="font-weight:600;color:var(--primary)">Net Amount Payable</span>
          <span id="sc-net" style="font-size:20px;font-weight:800;color:var(--primary)">₨ 0</span>
        </div>
      </div>
      <div class="col-12"><label class="form-label-custom">Remarks</label>
        <textarea class="form-control-custom" id="sc-remarks" rows="2" placeholder="Optional note…"></textarea></div>
    </div>`, ()=>{
    const student = document.getElementById('sc-student').value;
    const struct  = document.getElementById('sc-struct').value;
    const due     = document.getElementById('sc-due').value;
    if (!student||!struct||!due) { showToast('Student, structure and due date required','danger'); return false; }

    const items = DB.get('fee_structure_items').filter(i=>i.structure_id==struct);
    const gross  = items.reduce((s,i)=>s+parseFloat(i.amount||0),0);
    const disc   = parseFloat(document.getElementById('sc-discount').value)||0;
    const fine   = parseFloat(document.getElementById('sc-fine').value)||0;
    const net    = gross - disc + fine;
    const series = document.getElementById('sc-series').value;
    const challanNo = nextChallanNo(series);

    const challans = DB.get('challans');
    const rec = {
      id: DB.nextId('challans'), series_id: parseInt(series),
      challan_no: challanNo, student_id: parseInt(student),
      structure_id: parseInt(struct),
      installment_id: document.getElementById('sc-inst').value ? parseInt(document.getElementById('sc-inst').value) : null,
      type:'system', gross_amount:gross, discount:disc, fine_amount:fine, net_amount:net,
      due_date:due, status:'unpaid', remarks:document.getElementById('sc-remarks').value,
      created_by:1, created_at:new Date().toISOString(), updated_at:new Date().toISOString()
    };
    challans.push(rec);
    DB.set('challans', challans);

    // Save challan items
    const challanItems = DB.get('challan_items');
    items.forEach(i=>{
      challanItems.push({ id:Date.now()+i.category_id, challan_id:rec.id, category_id:i.category_id, amount:i.amount });
    });
    DB.set('challan_items', challanItems);
    showToast(`Challan ${challanNo} generated`,'success');
    logActivity(`Challan ${challanNo} generated`,'receipt','#d1fae5','#065f46');
    renderChallanSummaryBar(); renderChallansTable(); return true;
  });
};

window.loadInstallmentsForStruct = function() {
  const structId = document.getElementById('sc-struct')?.value;
  const instSel  = document.getElementById('sc-inst');
  const preview  = document.getElementById('sc-items-preview');
  if (!structId) return;
  const plans = DB.get('installment_plans').filter(p=>p.structure_id==structId);
  if (instSel) {
    instSel.innerHTML = '<option value="">Full / Not installment-based</option>' +
      plans.map(p=>`<option value="${p.id}">${p.label} — ${pkr(p.amount)}</option>`).join('');
  }
  const items = DB.get('fee_structure_items').filter(i=>i.structure_id==structId);
  if (preview) {
    preview.innerHTML = items.length
      ? `<div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:10px">Fee Breakdown</div>
        ${items.map(i=>`<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border);font-size:13px">
          <span>${getCategoryName(i.category_id)}</span><strong>${pkr(i.amount)}</strong></div>`).join('')}
        <div style="display:flex;justify-content:space-between;padding:8px 0;font-size:14px;font-weight:700">
          <span>Gross Total</span><span style="color:var(--primary)">${pkr(items.reduce((s,i)=>s+parseFloat(i.amount||0),0))}</span></div>`
      : '<div style="color:var(--text-muted);font-size:13px">No fee items in this structure</div>';
  }
  recalcChallanNet();
};

window.recalcChallanNet = function() {
  const structId = document.getElementById('sc-struct')?.value;
  const items = structId ? DB.get('fee_structure_items').filter(i=>i.structure_id==structId) : [];
  const gross = items.reduce((s,i)=>s+parseFloat(i.amount||0),0);
  const disc  = parseFloat(document.getElementById('sc-discount')?.value)||0;
  const fine  = parseFloat(document.getElementById('sc-fine')?.value)||0;
  const el = document.getElementById('sc-net');
  if (el) el.textContent = pkr(gross - disc + fine);
};

// ── MANUAL CHALLAN ────────────────────────────────────────────
window.openManualChallanForm = function() {
  const cats = DB.get('fee_categories').filter(c=>c.is_active);
  openModal('Manual Challan', `
    <div class="row g-3">
      <div class="col-md-6"><label class="form-label-custom">Student *</label>
        <select class="form-select-custom" id="mc-student">
          <option value="">Select…</option>${studentOptions()}</select></div>
      <div class="col-md-6"><label class="form-label-custom">Due Date *</label>
        <input type="date" class="form-control-custom" id="mc-due" value="${new Date().toISOString().slice(0,10)}"></div>
      <div class="col-12"><label class="form-label-custom">Fee Items</label>
        <div id="mc-items">
          <div class="row g-2 mb-2 mc-item-row">
            <div class="col-6"><select class="form-select-custom mc-cat" onchange="recalcManualTotal()">
              <option value="">Category…</option>
              ${cats.map(c=>`<option value="${c.id}">${c.name}</option>`).join('')}
            </select></div>
            <div class="col-4"><input type="number" class="form-control-custom mc-amt" placeholder="Amount" oninput="recalcManualTotal()"></div>
            <div class="col-2"><button class="btn-outline-custom w-100" onclick="addManualItem()"><i class="bi bi-plus"></i></button></div>
          </div>
        </div></div>
      <div class="col-md-4"><label class="form-label-custom">Discount (₨)</label>
        <input type="number" class="form-control-custom" id="mc-disc" value="0" oninput="recalcManualTotal()"></div>
      <div class="col-md-4"><label class="form-label-custom">Fine (₨)</label>
        <input type="number" class="form-control-custom" id="mc-fine" value="0" oninput="recalcManualTotal()"></div>
      <div class="col-md-4"><label class="form-label-custom">Series</label>
        <select class="form-select-custom" id="mc-series">
          ${DB.get('challan_series').filter(s=>s.is_active).map(s=>
            `<option value="${s.id}" ${s.type==='manual'?'selected':''}>${s.prefix}</option>`).join('')}
        </select></div>
      <div class="col-12">
        <div style="padding:12px 16px;background:var(--primary-light);border-radius:8px;display:flex;justify-content:space-between">
          <span style="font-weight:600;color:var(--primary)">Net Amount</span>
          <span id="mc-net" style="font-size:20px;font-weight:800;color:var(--primary)">₨ 0</span>
        </div>
      </div>
      <div class="col-12"><label class="form-label-custom">Remarks</label>
        <textarea class="form-control-custom" id="mc-remarks" rows="2"></textarea></div>
    </div>`, ()=>{
    const student = document.getElementById('mc-student').value;
    const due = document.getElementById('mc-due').value;
    if (!student||!due) { showToast('Student and due date required','danger'); return false; }

    const items = [];
    document.querySelectorAll('.mc-item-row').forEach(row=>{
      const cat = row.querySelector('.mc-cat')?.value;
      const amt = parseFloat(row.querySelector('.mc-amt')?.value)||0;
      if (cat && amt>0) items.push({ category_id:parseInt(cat), amount:amt });
    });
    if (!items.length) { showToast('Add at least one fee item','danger'); return false; }

    const gross = items.reduce((s,i)=>s+i.amount,0);
    const disc  = parseFloat(document.getElementById('mc-disc').value)||0;
    const fine  = parseFloat(document.getElementById('mc-fine').value)||0;
    const net   = gross-disc+fine;
    const series = document.getElementById('mc-series').value;
    const challanNo = nextChallanNo(series);
    const challans = DB.get('challans');
    const rec = { id:DB.nextId('challans'), series_id:parseInt(series), challan_no:challanNo,
      student_id:parseInt(student), type:'manual', gross_amount:gross, discount:disc,
      fine_amount:fine, net_amount:net, due_date:due, status:'unpaid',
      remarks:document.getElementById('mc-remarks').value, created_at:new Date().toISOString(), updated_at:new Date().toISOString() };
    challans.push(rec);
    DB.set('challans', challans);
    const challanItems = DB.get('challan_items');
    items.forEach(i=>challanItems.push({ id:Date.now()+i.category_id, challan_id:rec.id, ...i }));
    DB.set('challan_items', challanItems);
    showToast(`Manual challan ${challanNo} created`,'success');
    renderChallanSummaryBar(); renderChallansTable(); return true;
  });
};

window.addManualItem = function() {
  const cats = DB.get('fee_categories').filter(c=>c.is_active);
  const div = document.createElement('div');
  div.className = 'row g-2 mb-2 mc-item-row';
  div.innerHTML = `
    <div class="col-6"><select class="form-select-custom mc-cat" onchange="recalcManualTotal()">
      <option value="">Category…</option>
      ${cats.map(c=>`<option value="${c.id}">${c.name}</option>`).join('')}
    </select></div>
    <div class="col-4"><input type="number" class="form-control-custom mc-amt" placeholder="Amount" oninput="recalcManualTotal()"></div>
    <div class="col-2"><button class="btn-outline-custom w-100" onclick="this.closest('.mc-item-row').remove();recalcManualTotal()" style="color:var(--danger)"><i class="bi bi-x"></i></button></div>`;
  document.getElementById('mc-items')?.appendChild(div);
};

window.recalcManualTotal = function() {
  let gross = 0;
  document.querySelectorAll('.mc-item-row').forEach(row=>{
    if (row.querySelector('.mc-cat')?.value) gross += parseFloat(row.querySelector('.mc-amt')?.value)||0;
  });
  const disc = parseFloat(document.getElementById('mc-disc')?.value)||0;
  const fine = parseFloat(document.getElementById('mc-fine')?.value)||0;
  const el = document.getElementById('mc-net'); if (el) el.textContent=pkr(gross-disc+fine);
};

// ── MISC CHALLAN WIZARD ───────────────────────────────────────
window.openMiscChallanWizard = function() {
  const templates = DB.get('misc_challan_templates').filter(t=>t.is_active);
  openModal('Misc / Utility Challan', `
    <div class="row g-3">
      <div class="col-md-6"><label class="form-label-custom">Student *</label>
        <select class="form-select-custom" id="misc-student">
          <option value="">Select…</option>${studentOptions()}</select></div>
      <div class="col-md-6"><label class="form-label-custom">Template (optional)</label>
        <select class="form-select-custom" id="misc-template" onchange="applyMiscTemplate()">
          <option value="">Custom / No template</option>
          ${templates.map(t=>`<option value="${t.id}">${t.name} — ${pkr(t.default_amount)}</option>`).join('')}
        </select></div>
      <div class="col-md-6"><label class="form-label-custom">Description *</label>
        <input type="text" class="form-control-custom" id="misc-desc" placeholder="e.g. Library fine for Oct"></div>
      <div class="col-md-6"><label class="form-label-custom">Amount (₨) *</label>
        <input type="number" class="form-control-custom" id="misc-amt" placeholder="0" min="0"></div>
      <div class="col-md-6"><label class="form-label-custom">Due Date *</label>
        <input type="date" class="form-control-custom" id="misc-due" value="${new Date().toISOString().slice(0,10)}"></div>
      <div class="col-md-6"><label class="form-label-custom">Category</label>
        <select class="form-select-custom" id="misc-cat">
          ${DB.get('fee_categories').map(c=>`<option value="${c.id}">${c.name}</option>`).join('')}
        </select></div>
    </div>`, ()=>{
    const student = document.getElementById('misc-student').value;
    const desc    = document.getElementById('misc-desc').value.trim();
    const amt     = parseFloat(document.getElementById('misc-amt').value)||0;
    const due     = document.getElementById('misc-due').value;
    if (!student||!desc||!amt||!due) { showToast('All fields required','danger'); return false; }
    const series = DB.get('challan_series').find(s=>s.type==='misc'&&s.is_active);
    const challanNo = nextChallanNo(series?.id||1);
    const challans = DB.get('challans');
    const rec = { id:DB.nextId('challans'), series_id:series?.id||1, challan_no:challanNo,
      student_id:parseInt(student), type:'misc', gross_amount:amt, discount:0, fine_amount:0,
      net_amount:amt, due_date:due, status:'unpaid', remarks:desc,
      created_at:new Date().toISOString(), updated_at:new Date().toISOString() };
    challans.push(rec);
    DB.set('challans', challans);
    const challanItems = DB.get('challan_items');
    challanItems.push({ id:Date.now(), challan_id:rec.id, category_id:parseInt(document.getElementById('misc-cat').value)||1, amount:amt, note:desc });
    DB.set('challan_items', challanItems);
    showToast(`Misc challan ${challanNo} created`,'success');
    renderChallanSummaryBar(); renderChallansTable(); return true;
  });
};

window.applyMiscTemplate = function() {
  const id = document.getElementById('misc-template')?.value;
  if (!id) return;
  const t = DB.get('misc_challan_templates').find(x=>x.id==id);
  if (!t) return;
  const desc = document.getElementById('misc-desc'); if (desc) desc.value=t.name;
  const amt  = document.getElementById('misc-amt');  if (amt)  amt.value=t.default_amount;
  const cat  = document.getElementById('misc-cat');  if (cat)  cat.value=t.category_id;
};

// ── VIEW / PRINT CHALLAN ──────────────────────────────────────
window.viewChallan = function(id) {
  const c = DB.get('challans').find(x=>x.id===id);
  if (!c) return;
  const si = getStudentInfo(c.student_id);
  const stu = DB.get('students').find(x=>x.id==c.student_id);
  const prog = stu ? DB.get('programs').find(p=>p.id==stu.program_id) : null;
  const sess = stu ? DB.get('sessions').find(s=>s.id==stu.session_id) : null;
  const items = DB.get('challan_items').filter(i=>i.challan_id===id);
  const payments = DB.get('payments').filter(p=>p.challan_id===id);
  const totalPaid = payments.reduce((s,p)=>s+parseFloat(p.amount_paid||0),0);
  const remaining = parseFloat(c.net_amount||0)-totalPaid;
  const concessions = DB.get('student_concessions').filter(x=>x.challan_id===id);

  const body = `
    <div style="border:2px solid var(--primary);border-radius:12px;overflow:hidden">
      <!-- Header -->
      <div style="background:var(--primary);color:#fff;padding:16px 20px;display:flex;justify-content:space-between;align-items:center">
        <div>
          <div style="font-size:18px;font-weight:800">FEE CHALLAN</div>
          <div style="font-size:12px;opacity:.8">Institute Management System</div>
        </div>
        <div style="text-align:right">
          <div class="mono" style="font-size:16px;font-weight:800">${c.challan_no}</div>
          <div style="font-size:11px;opacity:.8">Due: ${fmtDate(c.due_date)}</div>
        </div>
      </div>
      <!-- Student info -->
      <div style="padding:16px 20px;display:grid;grid-template-columns:1fr 1fr;gap:12px;background:var(--body-bg)">
        ${infoRow('Student Name', si.name)}
        ${infoRow('Roll Number', `<span class="mono" style="color:var(--primary);font-weight:700">${si.roll}</span>`)}
        ${infoRow('Program', prog?.name||'—')}
        ${infoRow('Session', sess?.name||'—')}
        ${infoRow('Phone', si.phone||'—')}
        ${infoRow('Challan Type', c.type.toUpperCase())}
      </div>
      <!-- Fee items -->
      <div style="padding:16px 20px">
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:10px">Fee Breakdown</div>
        ${items.map(i=>`
          <div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--border);font-size:13px">
            <span>${getCategoryName(i.category_id)}${i.note?` <span style="color:var(--text-muted);font-size:11px">(${i.note})</span>`:''}
            </span><strong>${pkr(i.amount)}</strong>
          </div>`).join('')}
        <div style="display:flex;justify-content:space-between;padding:8px 0;font-size:13px;color:var(--text-muted)">
          <span>Gross Total</span><span>${pkr(c.gross_amount)}</span></div>
        ${c.discount>0?`<div style="display:flex;justify-content:space-between;padding:4px 0;font-size:13px;color:var(--success)">
          <span>Discount</span><span>- ${pkr(c.discount)}</span></div>`:''}
        ${concessions.map(x=>`<div style="display:flex;justify-content:space-between;padding:4px 0;font-size:12px;color:var(--success)">
          <span>Concession: ${DB.get('concessions').find(co=>co.id==x.concession_id)?.name||''}</span>
          <span>- ${pkr(x.applied_amount)}</span></div>`).join('')}
        ${c.fine_amount>0?`<div style="display:flex;justify-content:space-between;padding:4px 0;font-size:13px;color:var(--danger)">
          <span>Late Fine</span><span>+ ${pkr(c.fine_amount)}</span></div>`:''}
        <div style="display:flex;justify-content:space-between;padding:10px 0;font-size:16px;font-weight:800;border-top:2px solid var(--border);margin-top:4px">
          <span style="color:var(--primary)">Net Payable</span><span style="color:var(--primary)">${pkr(c.net_amount)}</span></div>
        <div style="display:flex;justify-content:space-between;padding:4px 0;font-size:13px;color:var(--success);font-weight:600">
          <span>Amount Paid</span><span>${pkr(totalPaid)}</span></div>
        ${remaining>0?`<div style="display:flex;justify-content:space-between;padding:4px 0;font-size:14px;font-weight:700;color:var(--danger)">
          <span>Remaining Balance</span><span>${pkr(remaining)}</span></div>`:''}
      </div>
      <!-- Payments history -->
      ${payments.length?`
        <div style="padding:0 20px 16px">
          <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:8px">Payment History</div>
          ${payments.map(p=>`<div style="display:flex;justify-content:space-between;align-items:center;padding:6px 0;border-bottom:1px solid var(--border);font-size:12px">
            <span>${fmtDate(p.payment_date)} · ${paymentModeBadge(p.payment_mode)}</span>
            <strong style="color:var(--success)">${pkr(p.amount_paid)}</strong>
          </div>`).join('')}
        </div>`:''}
      <!-- Status footer -->
      <div style="padding:12px 20px;background:${c.status==='paid'?'#d1fae5':c.status==='overdue'?'#fee2e2':'#fef3c7'};
        display:flex;justify-content:space-between;align-items:center">
        <span style="font-weight:700;font-size:14px;color:${c.status==='paid'?'#065f46':c.status==='overdue'?'#991b1b':'#92400e'}">
          Status: ${c.status.toUpperCase()}</span>
        <span style="font-size:11px;color:var(--text-muted)">${c.remarks||''}</span>
      </div>
    </div>`;

  document.getElementById('sharedModalTitle').textContent = `Challan — ${c.challan_no}`;
  document.getElementById('sharedModalBody').innerHTML = body;
  document.getElementById('sharedModalFooter').innerHTML = `
    <button class="btn-outline-custom" data-bs-dismiss="modal">Close</button>
    <button class="btn-outline-custom" onclick="window.print()"><i class="bi bi-printer"></i> Print</button>
    <button class="btn-primary-custom" onclick="openPaymentForm(${id});bootstrap.Modal.getInstance(document.getElementById('sharedModal')).hide()" ${c.status==='paid'?'disabled':''}>
      <i class="bi bi-cash-coin"></i> Record Payment
    </button>`;
  new bootstrap.Modal(document.getElementById('sharedModal')).show();
};

window.openChallanEditForm = function(id) {
  const challans = DB.get('challans');
  const c = challans.find(x=>x.id===id);
  if (!c) return;
  openModal(`Edit Challan — ${c.challan_no}`,`
    <div class="row g-3">
      <div class="col-md-6"><label class="form-label-custom">Due Date</label>
        <input type="date" class="form-control-custom" id="ce-due" value="${c.due_date}"></div>
      <div class="col-md-6"><label class="form-label-custom">Status</label>
        <select class="form-select-custom" id="ce-status">
          ${['unpaid','partial','paid','overdue','cancelled','waived'].map(s=>
            `<option value="${s}" ${s===c.status?'selected':''}>${s}</option>`).join('')}
        </select></div>
      <div class="col-md-4"><label class="form-label-custom">Discount (₨)</label>
        <input type="number" class="form-control-custom" id="ce-disc" value="${c.discount||0}" min="0"></div>
      <div class="col-md-4"><label class="form-label-custom">Fine (₨)</label>
        <input type="number" class="form-control-custom" id="ce-fine" value="${c.fine_amount||0}" min="0"></div>
      <div class="col-md-4"><label class="form-label-custom">Net Amount</label>
        <input type="number" class="form-control-custom" id="ce-net" value="${c.net_amount}" min="0"></div>
      <div class="col-12"><label class="form-label-custom">Remarks</label>
        <textarea class="form-control-custom" id="ce-remarks" rows="2">${c.remarks||''}</textarea></div>
    </div>`,()=>{
    const idx = challans.findIndex(x=>x.id===id);
    challans[idx] = { ...c,
      due_date:   document.getElementById('ce-due').value,
      status:     document.getElementById('ce-status').value,
      discount:   parseFloat(document.getElementById('ce-disc').value)||0,
      fine_amount:parseFloat(document.getElementById('ce-fine').value)||0,
      net_amount: parseFloat(document.getElementById('ce-net').value)||0,
      remarks:    document.getElementById('ce-remarks').value,
      updated_at: new Date().toISOString()
    };
    DB.set('challans', challans);
    showToast('Challan updated','success');
    renderChallanSummaryBar(); renderChallansTable(); return true;
  });
};

window.deleteChallan = function(id) {
  const c = DB.get('challans').find(x=>x.id===id);
  confirmDelete(`Delete challan ${c?.challan_no}? Payments for this challan will also be removed.`,()=>{
    DB.set('challans', DB.get('challans').filter(x=>x.id!==id));
    DB.set('challan_items', DB.get('challan_items').filter(x=>x.challan_id!==id));
    DB.set('payments', DB.get('payments').filter(x=>x.challan_id!==id));
    showToast('Challan deleted','danger');
    renderChallanSummaryBar(); renderChallansTable();
  });
};

window.exportChallansCSV = function() {
  const students = DB.get('students');
  const data = DB.get('challans');
  if (!data.length) { showToast('No data to export','warning'); return; }
  const headers = ['Challan No','Student Name','Roll No','Type','Gross','Discount','Fine','Net','Status','Due Date','Paid','Remaining'];
  const rows = data.map(c=>{
    const si = getStudentInfo(c.student_id);
    const paid = getChallanPaymentTotal(c.id);
    return [c.challan_no, si.name, si.roll, c.type, c.gross_amount, c.discount, c.fine_amount,
      c.net_amount, c.status, c.due_date, paid, (parseFloat(c.net_amount||0)-paid).toFixed(0)]
      .map(v=>`"${v||''}"`).join(',');
  });
  const a = document.createElement('a');
  a.href='data:text/csv;charset=utf-8,'+encodeURIComponent([headers.join(','),...rows].join('\n'));
  a.download=`challans_${new Date().toISOString().slice(0,10)}.csv`;
  a.click(); showToast('Challans exported','success');
};


// ══════════════════════════════════════════════════════════════
//  3. PAYMENTS MODULE
// ══════════════════════════════════════════════════════════════
let payState = { search:'', mode:'', dateFrom:'', dateTo:'', program:'', session:'', page:1, perPage:15 };

window.init_payments = function() {
  document.getElementById('payments-root').innerHTML = `
    <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
      <div>
        <h5 style="font-weight:800;margin:0">Payments</h5>
        <div style="font-size:12px;color:var(--text-muted)">All fee collection receipts</div>
      </div>
      <div class="d-flex gap-2">
        <button class="btn-outline-custom" onclick="exportPaymentsCSV()"><i class="bi bi-download"></i> Export CSV</button>
        <button class="btn-primary-custom" onclick="openPaymentForm()"><i class="bi bi-plus-lg"></i> Record Payment</button>
      </div>
    </div>

    <!-- Summary cards -->
    <div class="row g-3 mb-3" id="pay-summary-cards"></div>

    <!-- Filters -->
    <div class="card mb-3">
      <div class="card-body-custom">
        <div class="row g-2 align-items-end">
          <div class="col-sm-6 col-lg-3">
            <label class="form-label-custom">Search</label>
            <div class="search-wrap"><i class="bi bi-search"></i>
              <input type="text" class="form-control-custom" id="pay-search"
                placeholder="Receipt no, challan no, name…" oninput="payFilterChange()">
            </div>
          </div>
          <div class="col-sm-6 col-lg-2">
            <label class="form-label-custom">Payment Mode</label>
            <select class="form-select-custom" id="pay-mode" onchange="payFilterChange()">
              <option value="">All Modes</option>
              ${['cash','bank_deposit','online','cheque','easypaisa','jazzcash'].map(m=>
                `<option value="${m}">${m.replace('_',' ')}</option>`).join('')}
            </select>
          </div>
          <div class="col-sm-6 col-lg-2">
            <label class="form-label-custom">Program</label>
            <select class="form-select-custom" id="pay-program" onchange="payFilterChange()">
              <option value="">All</option>
              ${DB.get('programs').map(p=>`<option value="${p.id}">${p.code}</option>`).join('')}
            </select>
          </div>
          <div class="col-sm-6 col-lg-2">
            <label class="form-label-custom">Date From</label>
            <input type="date" class="form-control-custom" id="pay-from" onchange="payFilterChange()">
          </div>
          <div class="col-sm-6 col-lg-2">
            <label class="form-label-custom">Date To</label>
            <input type="date" class="form-control-custom" id="pay-to" onchange="payFilterChange()">
          </div>
          <div class="col-auto d-flex gap-2">
            <button class="btn-outline-custom" onclick="clearPayFilters()"><i class="bi bi-x-circle"></i> Clear</button>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header-custom">
        <i class="bi bi-cash-stack" style="color:var(--success);font-size:17px"></i>
        <span class="card-title">Payment Receipts</span>
        <span id="pay-count" style="font-size:12px;color:var(--text-muted);margin-left:4px"></span>
        <div class="ms-auto d-flex align-items-center gap-2">
          <span style="font-size:12px;color:var(--text-muted)">Total Collected:</span>
          <span id="pay-total" style="font-size:14px;font-weight:800;color:var(--success)"></span>
        </div>
      </div>
      <div style="overflow-x:auto">
        <table class="table-custom">
          <thead>
            <tr><th>Receipt No</th><th>Challan No</th><th>Student</th><th>Amount Paid</th>
              <th>Mode</th><th>Bank/Ref</th><th>Date</th><th>Actions</th></tr>
          </thead>
          <tbody id="pay-table-body"></tbody>
        </table>
      </div>
      <div class="card-body-custom" id="pay-pagination" style="padding-top:12px;border-top:1px solid var(--border)"></div>
    </div>`;

  renderPaymentSummaryCards();
  renderPaymentsTable();
};

function renderPaymentSummaryCards() {
  const payments = DB.get('payments');
  const today = new Date().toISOString().slice(0,10);
  const thisMonth = new Date().toISOString().slice(0,7);
  const todayTotal = payments.filter(p=>p.payment_date===today).reduce((s,p)=>s+parseFloat(p.amount_paid||0),0);
  const monthTotal = payments.filter(p=>p.payment_date?.startsWith(thisMonth)).reduce((s,p)=>s+parseFloat(p.amount_paid||0),0);
  const allTotal   = payments.reduce((s,p)=>s+parseFloat(p.amount_paid||0),0);
  const modeBreakdown = {};
  payments.forEach(p=>{ modeBreakdown[p.payment_mode]=(modeBreakdown[p.payment_mode]||0)+parseFloat(p.amount_paid||0); });

  const cards = document.getElementById('pay-summary-cards');
  if (!cards) return;
  cards.innerHTML = `
    <div class="col-sm-6 col-lg-3">
      <div class="stat-card"><div class="stat-icon green"><i class="bi bi-cash-coin"></i></div>
        <div><div class="stat-value" style="font-size:20px">${pkr(allTotal)}</div>
          <div class="stat-label">Total Collected</div>
          <div class="stat-change up">${payments.length} receipts</div></div></div>
    </div>
    <div class="col-sm-6 col-lg-3">
      <div class="stat-card"><div class="stat-icon blue"><i class="bi bi-calendar-month"></i></div>
        <div><div class="stat-value" style="font-size:20px">${pkr(monthTotal)}</div>
          <div class="stat-label">This Month</div>
          <div class="stat-change up">${payments.filter(p=>p.payment_date?.startsWith(thisMonth)).length} payments</div></div></div>
    </div>
    <div class="col-sm-6 col-lg-3">
      <div class="stat-card"><div class="stat-icon teal"><i class="bi bi-sun"></i></div>
        <div><div class="stat-value" style="font-size:20px">${pkr(todayTotal)}</div>
          <div class="stat-label">Today</div>
          <div class="stat-change up">${payments.filter(p=>p.payment_date===today).length} payments</div></div></div>
    </div>
    <div class="col-sm-6 col-lg-3">
      <div class="stat-card"><div class="stat-icon orange"><i class="bi bi-pie-chart"></i></div>
        <div style="flex:1">
          <div class="stat-label" style="margin-bottom:6px">By Mode</div>
          ${Object.entries(modeBreakdown).map(([m,v])=>`
            <div style="display:flex;justify-content:space-between;font-size:11px;margin-bottom:2px">
              <span style="color:var(--text-muted);text-transform:capitalize">${m.replace('_',' ')}</span>
              <strong>${pkr(v)}</strong>
            </div>`).join('')}
        </div></div>
    </div>`;
}

function payFilterChange() {
  payState.search  = document.getElementById('pay-search')?.value || '';
  payState.mode    = document.getElementById('pay-mode')?.value || '';
  payState.program = document.getElementById('pay-program')?.value || '';
  payState.dateFrom= document.getElementById('pay-from')?.value || '';
  payState.dateTo  = document.getElementById('pay-to')?.value || '';
  payState.page    = 1;
  renderPaymentsTable();
}
function clearPayFilters() {
  payState = { search:'', mode:'', dateFrom:'', dateTo:'', program:'', session:'', page:1, perPage:15 };
  ['pay-search','pay-mode','pay-program','pay-from','pay-to'].forEach(id=>{ const e=document.getElementById(id);if(e)e.value=''; });
  renderPaymentsTable();
}

function renderPaymentsTable() {
  let data = DB.get('payments');
  const challans = DB.get('challans');
  const students = DB.get('students');

  const q = (payState.search||'').toLowerCase();
  if (q) data = data.filter(p=>{
    const c = challans.find(x=>x.id===p.challan_id);
    const si = getStudentInfo(c?.student_id);
    return (p.receipt_no||'').toLowerCase().includes(q)||(c?.challan_no||'').toLowerCase().includes(q)||(si.name||'').toLowerCase().includes(q)||(si.roll||'').toLowerCase().includes(q);
  });
  if (payState.mode)    data = data.filter(p=>p.payment_mode===payState.mode);
  if (payState.dateFrom)data = data.filter(p=>p.payment_date>=payState.dateFrom);
  if (payState.dateTo)  data = data.filter(p=>p.payment_date<=payState.dateTo);
  if (payState.program) {
    const progStudents = students.filter(s=>s.program_id==payState.program).map(s=>s.id);
    const progChallans = challans.filter(c=>progStudents.includes(c.student_id)).map(c=>c.id);
    data = data.filter(p=>progChallans.includes(p.challan_id));
  }
  data = [...data].sort((a,b)=>b.id-a.id);

  const total = data.length;
  const totalAmt = data.reduce((s,p)=>s+parseFloat(p.amount_paid||0),0);
  const el = document.getElementById('pay-count'); if (el) el.textContent=`(${total})`;
  const te = document.getElementById('pay-total'); if (te) te.textContent=pkr(totalAmt);

  const { page, perPage } = payState;
  const sliced = data.slice((page-1)*perPage, page*perPage);

  const tbody = document.getElementById('pay-table-body');
  if (!tbody) return;
  tbody.innerHTML = sliced.length ? sliced.map(p=>{
    const c  = challans.find(x=>x.id===p.challan_id);
    const si = getStudentInfo(c?.student_id);
    return `<tr>
      <td class="mono" style="font-size:12px;font-weight:700;color:var(--success)">${p.receipt_no||'#'+p.id}</td>
      <td class="mono" style="font-size:12px;color:var(--primary)">${c?.challan_no||'—'}</td>
      <td>
        <div style="font-weight:600;font-size:13px">${si.name}</div>
        <div class="mono" style="font-size:11px;color:var(--primary)">${si.roll}</div>
      </td>
      <td style="font-weight:800;font-size:14px;color:var(--success)">${pkr(p.amount_paid)}</td>
      <td>${paymentModeBadge(p.payment_mode)}</td>
      <td style="font-size:12px">
        ${p.bank_name?`<div>${p.bank_name}</div>`:''}
        ${p.transaction_ref?`<div style="color:var(--text-muted)">${p.transaction_ref}</div>`:''}
      </td>
      <td style="font-size:12px;color:var(--text-muted)">${fmtDate(p.payment_date)}</td>
      <td>
        <div class="d-flex gap-1">
          <button class="btn-icon view" onclick="viewPaymentReceipt(${p.id})"><i class="bi bi-eye"></i></button>
          <button class="btn-icon delete" onclick="deletePayment(${p.id})"><i class="bi bi-trash3"></i></button>
        </div>
      </td>
    </tr>`;
  }).join('')
  : `<tr><td colspan="8"><div class="empty-state"><i class="bi bi-cash-stack"></i><p>No payments recorded</p></div></td></tr>`;

  const pag = document.getElementById('pay-pagination');
  if (pag) pag.innerHTML = buildPagination(total, page, perPage, 'goPayPage');
}

window.goPayPage = function(p) { payState.page=p; renderPaymentsTable(); };

window.openPaymentForm = function(challanId) {
  const challans = DB.get('challans').filter(c=>c.status!=='paid'&&c.status!=='cancelled');
  const c = challanId ? DB.get('challans').find(x=>x.id==challanId) : null;
  const paid = challanId ? getChallanPaymentTotal(challanId) : 0;
  const remaining = c ? parseFloat(c.net_amount||0) - paid : 0;

  openModal('Record Payment', `
    <div class="row g-3">
      <div class="col-md-12">
        <label class="form-label-custom">Challan *</label>
        <select class="form-select-custom" id="pf-challan" onchange="updatePaymentChallanInfo()">
          <option value="">Select challan…</option>
          ${challans.map(c2=>{
            const si=getStudentInfo(c2.student_id);
            return `<option value="${c2.id}" ${c2.id==challanId?'selected':''}>${c2.challan_no} — ${si.name} — ${pkr(c2.net_amount)} (${c2.status})</option>`;
          }).join('')}
        </select>
      </div>
      <div id="pf-challan-info" style="${c?'':'display:none'}">
        <div style="background:var(--primary-light);border-radius:8px;padding:12px;margin:0 12px">
          <div class="row g-2">
            <div class="col-4" style="font-size:12px"><span style="color:var(--text-muted)">Net Amount</span><br><strong id="pf-net">${pkr(c?.net_amount||0)}</strong></div>
            <div class="col-4" style="font-size:12px"><span style="color:var(--text-muted)">Already Paid</span><br><strong style="color:var(--success)" id="pf-paid">${pkr(paid)}</strong></div>
            <div class="col-4" style="font-size:12px"><span style="color:var(--text-muted)">Remaining</span><br><strong style="color:var(--danger)" id="pf-remaining">${pkr(remaining)}</strong></div>
          </div>
        </div>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Amount Paid (₨) *</label>
        <input type="number" class="form-control-custom" id="pf-amount" value="${remaining>0?remaining:''}" min="0" placeholder="0">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Payment Date *</label>
        <input type="date" class="form-control-custom" id="pf-date" value="${new Date().toISOString().slice(0,10)}">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Payment Mode *</label>
        <select class="form-select-custom" id="pf-mode">
          ${['cash','bank_deposit','online','cheque','easypaisa','jazzcash'].map(m=>
            `<option value="${m}">${m.replace(/_/g,' ')}</option>`).join('')}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Transaction / Slip Ref</label>
        <input type="text" class="form-control-custom" id="pf-ref" placeholder="Bank slip no or txn id">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Bank Name</label>
        <input type="text" class="form-control-custom" id="pf-bank" placeholder="e.g. HBL, UBL, MCB">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Branch Code</label>
        <input type="text" class="form-control-custom" id="pf-branch" placeholder="e.g. 0124">
      </div>
    </div>`, ()=>{
    const cId   = document.getElementById('pf-challan').value;
    const amt   = parseFloat(document.getElementById('pf-amount').value)||0;
    const date  = document.getElementById('pf-date').value;
    const mode  = document.getElementById('pf-mode').value;
    if (!cId)  { showToast('Select a challan','danger'); return false; }
    if (!amt)  { showToast('Enter amount','danger'); return false; }
    if (!date) { showToast('Enter payment date','danger'); return false; }

    const payments = DB.get('payments');
    const receiptNo = `RCP-${new Date().getFullYear()}-${String(DB.nextId('payments')).padStart(5,'0')}`;
    const rec = {
      id: DB.nextId('payments'), challan_id:parseInt(cId), amount_paid:amt,
      payment_date:date, payment_mode:mode,
      transaction_ref: document.getElementById('pf-ref').value.trim(),
      bank_name:       document.getElementById('pf-bank').value.trim(),
      branch_code:     document.getElementById('pf-branch').value.trim(),
      collected_by:1, receipt_no:receiptNo,
      created_at:new Date().toISOString()
    };
    payments.push(rec);
    DB.set('payments', payments);
    updateChallanStatus(parseInt(cId));
    showToast(`Payment recorded. Receipt: ${receiptNo}`,'success');
    logActivity(`Payment ${receiptNo} — ${pkr(amt)}`, 'cash-coin', '#d1fae5', '#065f46');
    renderPaymentsTable(); renderPaymentSummaryCards();
    renderChallanSummaryBar(); renderChallansTable();
    return true;
  });
};

window.updatePaymentChallanInfo = function() {
  const cId = document.getElementById('pf-challan')?.value;
  const info = document.getElementById('pf-challan-info');
  if (!cId) { if(info) info.style.display='none'; return; }
  const c = DB.get('challans').find(x=>x.id==cId);
  if (!c || !info) return;
  const paid = getChallanPaymentTotal(c.id);
  const rem  = parseFloat(c.net_amount||0)-paid;
  info.style.display='block';
  document.getElementById('pf-net').textContent = pkr(c.net_amount);
  document.getElementById('pf-paid').textContent = pkr(paid);
  document.getElementById('pf-remaining').textContent = pkr(rem);
  const amtEl = document.getElementById('pf-amount');
  if (amtEl && rem>0) amtEl.value = rem;
};

window.viewPaymentReceipt = function(id) {
  const p = DB.get('payments').find(x=>x.id===id);
  if (!p) return;
  const c  = DB.get('challans').find(x=>x.id===p.challan_id);
  const si = getStudentInfo(c?.student_id);
  const stu = DB.get('students').find(x=>x.id==c?.student_id);
  const prog = stu ? DB.get('programs').find(pr=>pr.id==stu.program_id) : null;

  const body = `
    <div style="border:2px solid var(--success);border-radius:12px;overflow:hidden;max-width:480px;margin:0 auto">
      <div style="background:var(--success);color:#fff;padding:14px 20px;display:flex;justify-content:space-between">
        <div><div style="font-size:16px;font-weight:800">PAYMENT RECEIPT</div>
          <div style="font-size:11px;opacity:.8">Institute Management System</div></div>
        <div style="text-align:right">
          <div class="mono" style="font-size:14px;font-weight:800">${p.receipt_no}</div>
          <div style="font-size:11px;opacity:.8">${fmtDate(p.payment_date)}</div>
        </div>
      </div>
      <div style="padding:16px 20px">
        ${infoRow('Student Name', si.name)}
        ${infoRow('Roll Number', `<span class="mono" style="color:var(--primary);font-weight:700">${si.roll}</span>`)}
        ${infoRow('Program', prog?.name||'—')}
        ${infoRow('Challan No', `<span class="mono" style="color:var(--primary)">${c?.challan_no||'—'}</span>`)}
        <hr style="margin:12px 0;border-color:var(--border)">
        ${infoRow('Amount Paid', `<strong style="font-size:18px;color:var(--success)">${pkr(p.amount_paid)}</strong>`)}
        ${infoRow('Payment Mode', paymentModeBadge(p.payment_mode))}
        ${p.bank_name?infoRow('Bank', p.bank_name):''}
        ${p.transaction_ref?infoRow('Ref / Slip No', `<span class="mono">${p.transaction_ref}</span>`):''}
        ${p.branch_code?infoRow('Branch', p.branch_code):''}
      </div>
      <div style="background:var(--body-bg);padding:10px 20px;text-align:center;font-size:11px;color:var(--text-muted)">
        Thank you for your payment. Keep this receipt for your records.
      </div>
    </div>`;

  document.getElementById('sharedModalTitle').textContent = `Receipt — ${p.receipt_no}`;
  document.getElementById('sharedModalBody').innerHTML = body;
  document.getElementById('sharedModalFooter').innerHTML = `
    <button class="btn-outline-custom" data-bs-dismiss="modal">Close</button>
    <button class="btn-outline-custom" onclick="window.print()"><i class="bi bi-printer"></i> Print</button>`;
  new bootstrap.Modal(document.getElementById('sharedModal')).show();
};

window.deletePayment = function(id) {
  const p = DB.get('payments').find(x=>x.id===id);
  confirmDelete(`Delete receipt ${p?.receipt_no}? Challan status will be recalculated.`, ()=>{
    const cId = p.challan_id;
    DB.set('payments', DB.get('payments').filter(x=>x.id!==id));
    updateChallanStatus(cId);
    showToast('Payment deleted','danger');
    renderPaymentsTable(); renderPaymentSummaryCards();
    renderChallanSummaryBar(); renderChallansTable();
  });
};

window.exportPaymentsCSV = function() {
  const data = DB.get('payments');
  if (!data.length) { showToast('No payments to export','warning'); return; }
  const challans = DB.get('challans');
  const headers = ['Receipt No','Challan No','Student','Roll No','Amount','Mode','Bank','Ref','Date'];
  const rows = data.map(p=>{
    const c=challans.find(x=>x.id===p.challan_id);
    const si=getStudentInfo(c?.student_id);
    return [p.receipt_no, c?.challan_no, si.name, si.roll, p.amount_paid, p.payment_mode,
      p.bank_name, p.transaction_ref, p.payment_date].map(v=>`"${v||''}"`).join(',');
  });
  const a=document.createElement('a');
  a.href='data:text/csv;charset=utf-8,'+encodeURIComponent([headers.join(','),...rows].join('\n'));
  a.download=`payments_${new Date().toISOString().slice(0,10)}.csv`;
  a.click(); showToast('Payments exported','success');
};


// ══════════════════════════════════════════════════════════════
//  4. CONCESSIONS MODULE
// ══════════════════════════════════════════════════════════════
window.init_concessions = function() {
  document.getElementById('concessions-root').innerHTML = `
    <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
      <div>
        <h5 style="font-weight:800;margin:0">Concessions & Scholarships</h5>
        <div style="font-size:12px;color:var(--text-muted)">Define concession types and apply to students</div>
      </div>
    </div>
    <ul class="nav mb-4" id="con-tabs" style="border-bottom:2px solid var(--border);gap:4px">
      ${['Concession Types','Student Concessions'].map((t,i)=>`
        <li class="nav-item">
          <button class="nav-link" id="con-tab-${i}" onclick="switchConTab(${i})"
            style="border:none;background:none;padding:8px 16px;font-size:13px;font-weight:600;
              color:var(--text-muted);border-bottom:2px solid transparent;margin-bottom:-2px;cursor:pointer">${t}</button>
        </li>`).join('')}
    </ul>
    <div id="con-tab-content"></div>`;
  switchConTab(0);
};

window.switchConTab = function(idx) {
  document.querySelectorAll('#con-tabs .nav-link').forEach((b,i)=>{
    b.style.color = i===idx?'var(--primary)':'var(--text-muted)';
    b.style.borderBottomColor = i===idx?'var(--primary)':'transparent';
  });
  [renderConcessionTypes, renderStudentConcessions][idx]?.();
};

function renderConcessionTypes() {
  const list = DB.get('concessions');
  document.getElementById('con-tab-content').innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <span style="font-size:14px;font-weight:700">Concession Types <span style="color:var(--text-muted);font-weight:400">(${list.length})</span></span>
      <button class="btn-primary-custom" onclick="openConcessionTypeForm()"><i class="bi bi-plus-lg"></i> Add</button>
    </div>
    <div class="card">
      <div style="overflow-x:auto">
        <table class="table-custom">
          <thead><tr><th>#</th><th>Name</th><th>Type</th><th>Value</th><th>Applies To</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${list.length ? list.map(c=>`
              <tr>
                <td class="mono" style="color:var(--text-muted)">#${c.id}</td>
                <td style="font-weight:600">${c.name}</td>
                <td>${c.type==='percent'?'<span class="badge-custom review">Percent</span>':'<span class="badge-custom pending">Flat</span>'}</td>
                <td style="font-weight:700;color:var(--primary)">${c.type==='percent'?c.value+'%':pkr(c.value)}</td>
                <td style="font-size:12px;text-transform:capitalize">${(c.applicable_on||'all').replace('_',' ')}</td>
                <td>${c.is_active?'<span class="badge-custom admitted">Active</span>':'<span class="badge-custom inactive">Inactive</span>'}</td>
                <td><div class="d-flex gap-1">
                  <button class="btn-icon edit" onclick="openConcessionTypeForm(${c.id})"><i class="bi bi-pencil"></i></button>
                  <button class="btn-icon delete" onclick="deleteConcessionType(${c.id})"><i class="bi bi-trash3"></i></button>
                </div></td>
              </tr>`).join('')
            : `<tr><td colspan="7"><div class="empty-state"><i class="bi bi-percent"></i><p>No concession types</p></div></td></tr>`}
          </tbody>
        </table>
      </div>
    </div>`;
}

window.openConcessionTypeForm = function(id) {
  const list = DB.get('concessions');
  const c = id ? list.find(x=>x.id===id) : null;
  openModal(c?'Edit Concession':'Add Concession Type',`
    <div class="row g-3">
      <div class="col-md-12"><label class="form-label-custom">Name *</label>
        <input type="text" class="form-control-custom" id="ct-name" value="${c?.name||''}" placeholder="e.g. Merit Scholarship"></div>
      <div class="col-md-6"><label class="form-label-custom">Type</label>
        <select class="form-select-custom" id="ct-type">
          <option value="percent" ${c?.type==='percent'?'selected':''}>Percentage (%)</option>
          <option value="flat"    ${c?.type==='flat'?'selected':''}>Flat Amount (₨)</option>
        </select></div>
      <div class="col-md-6"><label class="form-label-custom">Value *</label>
        <input type="number" class="form-control-custom" id="ct-val" value="${c?.value||''}" min="0" placeholder="20 or 5000"></div>
      <div class="col-md-6"><label class="form-label-custom">Applicable On</label>
        <select class="form-select-custom" id="ct-on">
          <option value="all"           ${c?.applicable_on==='all'?'selected':''}>All Fee Items</option>
          <option value="tuition_only"  ${c?.applicable_on==='tuition_only'?'selected':''}>Tuition Fee Only</option>
          <option value="specific_category" ${c?.applicable_on==='specific_category'?'selected':''}>Specific Category</option>
        </select></div>
      <div class="col-md-6"><label class="form-label-custom">Status</label>
        <select class="form-select-custom" id="ct-active">
          <option value="1" ${c?.is_active!==false?'selected':''}>Active</option>
          <option value="0" ${c?.is_active===false?'selected':''}>Inactive</option>
        </select></div>
    </div>`,()=>{
    const name = document.getElementById('ct-name').value.trim();
    const val  = parseFloat(document.getElementById('ct-val').value);
    if (!name||isNaN(val)) { showToast('Fill required fields','danger'); return false; }
    const record = { id:c?.id||DB.nextId('concessions'), name,
      type:document.getElementById('ct-type').value, value:val,
      applicable_on:document.getElementById('ct-on').value,
      is_active:document.getElementById('ct-active').value==='1' };
    if (c) { const idx=list.findIndex(x=>x.id===id); list[idx]=record; }
    else list.push(record);
    DB.set('concessions', list);
    showToast(c?'Concession updated':'Concession added','success');
    renderConcessionTypes(); return true;
  });
};

window.deleteConcessionType = function(id) {
  confirmDelete('Delete this concession type?',()=>{
    DB.set('concessions',DB.get('concessions').filter(x=>x.id!==id));
    showToast('Deleted','danger'); renderConcessionTypes();
  });
};

function renderStudentConcessions() {
  const list = DB.get('student_concessions');
  const concessions = DB.get('concessions');
  document.getElementById('con-tab-content').innerHTML = `
    <div class="d-flex justify-content-between align-items-center mb-3">
      <span style="font-size:14px;font-weight:700">Applied Concessions <span style="color:var(--text-muted);font-weight:400">(${list.length})</span></span>
      <button class="btn-primary-custom" onclick="openStudentConcessionForm()"><i class="bi bi-plus-lg"></i> Apply Concession</button>
    </div>
    <div class="card">
      <div style="overflow-x:auto">
        <table class="table-custom">
          <thead><tr><th>Student</th><th>Concession</th><th>Challan</th><th>Amount Applied</th><th>Approved</th><th>Actions</th></tr></thead>
          <tbody>
            ${list.length ? list.map(sc=>{
              const si=getStudentInfo(sc.student_id);
              const con=concessions.find(c=>c.id==sc.concession_id);
              const chal=DB.get('challans').find(c=>c.id==sc.challan_id);
              return `<tr>
                <td><strong>${si.name}</strong><br><span class="mono" style="font-size:11px;color:var(--primary)">${si.roll}</span></td>
                <td>${con?.name||'—'}</td>
                <td class="mono" style="font-size:12px">${chal?.challan_no||'General'}</td>
                <td style="font-weight:700;color:var(--success)">${pkr(sc.applied_amount)}</td>
                <td style="font-size:12px;color:var(--text-muted)">${fmtDate(sc.granted_at)}</td>
                <td><button class="btn-icon delete" onclick="deleteStudentConcession(${sc.id})"><i class="bi bi-trash3"></i></button></td>
              </tr>`;
            }).join('')
            : `<tr><td colspan="6"><div class="empty-state"><i class="bi bi-percent"></i><p>No concessions applied yet</p></div></td></tr>`}
          </tbody>
        </table>
      </div>
    </div>`;
}

window.openStudentConcessionForm = function() {
  const concessions = DB.get('concessions').filter(c=>c.is_active);
  const challans    = DB.get('challans').filter(c=>c.status!=='paid'&&c.status!=='cancelled');
  openModal('Apply Concession to Student',`
    <div class="row g-3">
      <div class="col-md-6"><label class="form-label-custom">Student *</label>
        <select class="form-select-custom" id="sc2-student">
          <option value="">Select…</option>${studentOptions()}</select></div>
      <div class="col-md-6"><label class="form-label-custom">Concession Type *</label>
        <select class="form-select-custom" id="sc2-con" onchange="calcConcessionAmount()">
          <option value="">Select…</option>
          ${concessions.map(c=>`<option value="${c.id}">${c.name} (${c.type==='percent'?c.value+'%':pkr(c.value)})</option>`).join('')}
        </select></div>
      <div class="col-md-6"><label class="form-label-custom">Linked Challan (optional)</label>
        <select class="form-select-custom" id="sc2-challan" onchange="calcConcessionAmount()">
          <option value="">General / Not linked</option>
          ${challans.map(c2=>{const si=getStudentInfo(c2.student_id);return `<option value="${c2.id}">${c2.challan_no} — ${si.name} (${pkr(c2.net_amount)})</option>`;}).join('')}
        </select></div>
      <div class="col-md-6"><label class="form-label-custom">Applied Amount (₨) *</label>
        <input type="number" class="form-control-custom" id="sc2-amt" placeholder="0" min="0"></div>
      <div class="col-12"><label class="form-label-custom">Note</label>
        <textarea class="form-control-custom" id="sc2-note" rows="2" placeholder="Approval note…"></textarea></div>
    </div>`,()=>{
    const student  = document.getElementById('sc2-student').value;
    const conId    = document.getElementById('sc2-con').value;
    const amt      = parseFloat(document.getElementById('sc2-amt').value)||0;
    if (!student||!conId||!amt) { showToast('Fill required fields','danger'); return false; }
    const list = DB.get('student_concessions');
    const challanId = document.getElementById('sc2-challan').value ? parseInt(document.getElementById('sc2-challan').value) : null;
    list.push({ id:DB.nextId('student_concessions'), student_id:parseInt(student),
      concession_id:parseInt(conId), challan_id:challanId,
      applied_amount:amt, note:document.getElementById('sc2-note').value,
      granted_at:new Date().toISOString(), approved_by:1 });
    DB.set('student_concessions', list);

    // Update challan discount if linked
    if (challanId) {
      const challans = DB.get('challans');
      const idx = challans.findIndex(x=>x.id===challanId);
      if (idx!==-1) {
        challans[idx].discount = (challans[idx].discount||0)+amt;
        challans[idx].net_amount = Math.max(0, parseFloat(challans[idx].gross_amount||0)+parseFloat(challans[idx].fine_amount||0)-challans[idx].discount);
        DB.set('challans', challans);
      }
    }
    showToast('Concession applied','success');
    renderStudentConcessions(); return true;
  });
};

window.calcConcessionAmount = function() {
  const conId    = document.getElementById('sc2-con')?.value;
  const challanId= document.getElementById('sc2-challan')?.value;
  if (!conId) return;
  const con = DB.get('concessions').find(c=>c.id==conId);
  if (!con) return;
  let base = 0;
  if (challanId) {
    const c = DB.get('challans').find(x=>x.id==challanId);
    base = parseFloat(c?.gross_amount||0);
  }
  const amt = document.getElementById('sc2-amt');
  if (!amt) return;
  if (con.type==='flat') amt.value = con.value;
  else if (base>0) amt.value = (base * con.value / 100).toFixed(0);
  else amt.value = con.value; // just show percentage value if no base
};

window.deleteStudentConcession = function(id) {
  confirmDelete('Remove this concession?',()=>{
    DB.set('student_concessions',DB.get('student_concessions').filter(x=>x.id!==id));
    showToast('Concession removed','danger'); renderStudentConcessions();
  });
};


// ══════════════════════════════════════════════════════════════
//  5. FINANCE REPORTS
// ══════════════════════════════════════════════════════════════
window.init_reports = function() {
  document.getElementById('reports-root').innerHTML = `
    <div class="d-flex align-items-center justify-content-between mb-3">
      <div>
        <h5 style="font-weight:800;margin:0">Finance Reports</h5>
        <div style="font-size:12px;color:var(--text-muted)">Collection, defaulter, program-wise, period analysis</div>
      </div>
    </div>

    <ul class="nav mb-4" id="rpt-tabs" style="border-bottom:2px solid var(--border);gap:4px">
      ${['Fee Collection','Defaulter List','Program-wise Analysis','Payment Mode Analysis','Monthly Trend','Student Ledger'].map((t,i)=>`
        <li class="nav-item">
          <button class="nav-link" id="rpt-tab-${i}" onclick="switchRptTab(${i})"
            style="border:none;background:none;padding:8px 16px;font-size:13px;font-weight:600;
              color:var(--text-muted);border-bottom:2px solid transparent;margin-bottom:-2px;cursor:pointer">${t}</button>
        </li>`).join('')}
    </ul>
    <div id="rpt-content"></div>`;
  switchRptTab(0);
};

window.switchRptTab = function(idx) {
  document.querySelectorAll('#rpt-tabs .nav-link').forEach((b,i)=>{
    b.style.color=i===idx?'var(--primary)':'var(--text-muted)';
    b.style.borderBottomColor=i===idx?'var(--primary)':'transparent';
  });
  const fns = [rptFeeCollection, rptDefaulterList, rptProgramWise, rptPaymentMode, rptMonthlyTrend, rptStudentLedger];
  fns[idx]?.();
};

// ── REPORT: FEE COLLECTION ────────────────────────────────────
function rptFeeCollection() {
  const rpt = document.getElementById('rpt-content');
  rpt.innerHTML = `
    <!-- Filters -->
    <div class="card mb-3">
      <div class="card-body-custom">
        <div class="row g-2 align-items-end">
          <div class="col-sm-3"><label class="form-label-custom">Date From</label>
            <input type="date" class="form-control-custom" id="rc-from"></div>
          <div class="col-sm-3"><label class="form-label-custom">Date To</label>
            <input type="date" class="form-control-custom" id="rc-to" value="${new Date().toISOString().slice(0,10)}"></div>
          <div class="col-sm-3"><label class="form-label-custom">Program</label>
            <select class="form-select-custom" id="rc-prog">
              <option value="">All Programs</option>
              ${DB.get('programs').map(p=>`<option value="${p.id}">${p.name}</option>`).join('')}
            </select></div>
          <div class="col-sm-3"><label class="form-label-custom">Session</label>
            <select class="form-select-custom" id="rc-sess">
              <option value="">All Sessions</option>
              ${DB.get('sessions').map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}
            </select></div>
          <div class="col-auto">
            <button class="btn-primary-custom" onclick="runFeeCollectionReport()"><i class="bi bi-funnel"></i> Run Report</button>
          </div>
          <div class="col-auto">
            <button class="btn-outline-custom" onclick="exportRptCSV()"><i class="bi bi-download"></i> Export</button>
          </div>
        </div>
      </div>
    </div>
    <div id="rc-output"></div>`;
  runFeeCollectionReport();
}

window.runFeeCollectionReport = function() {
  let payments = DB.get('payments');
  const challans  = DB.get('challans');
  const students  = DB.get('students');
  const from = document.getElementById('rc-from')?.value;
  const to   = document.getElementById('rc-to')?.value;
  const prog = document.getElementById('rc-prog')?.value;
  const sess = document.getElementById('rc-sess')?.value;

  if (from) payments = payments.filter(p=>p.payment_date>=from);
  if (to)   payments = payments.filter(p=>p.payment_date<=to);
  if (prog) {
    const pstudents = students.filter(s=>s.program_id==prog).map(s=>s.id);
    const pchallans = challans.filter(c=>pstudents.includes(c.student_id)).map(c=>c.id);
    payments = payments.filter(p=>pchallans.includes(p.challan_id));
  }
  if (sess) {
    const sstudents = students.filter(s=>s.session_id==sess).map(s=>s.id);
    const schallans = challans.filter(c=>sstudents.includes(c.student_id)).map(c=>c.id);
    payments = payments.filter(p=>schallans.includes(p.challan_id));
  }

  const totalCollected  = payments.reduce((s,p)=>s+parseFloat(p.amount_paid||0),0);
  const totalChallans   = challans.length;
  const totalIssued     = challans.reduce((s,c)=>s+parseFloat(c.net_amount||0),0);
  const totalPaid       = challans.filter(c=>c.status==='paid').length;
  const totalUnpaid     = challans.filter(c=>c.status==='unpaid'||c.status==='overdue').length;
  const collectionRate  = totalIssued>0 ? ((totalCollected/totalIssued)*100).toFixed(1) : 0;

  // Group by category
  const categoryTotals = {};
  payments.forEach(p=>{
    const c = challans.find(x=>x.id===p.challan_id);
    const items = DB.get('challan_items').filter(i=>i.challan_id===p.challan_id);
    items.forEach(i=>{
      const catName = getCategoryName(i.category_id);
      categoryTotals[catName]=(categoryTotals[catName]||0)+parseFloat(i.amount||0);
    });
  });

  const el = document.getElementById('rc-output');
  if (!el) return;
  el.innerHTML = `
    <!-- Summary -->
    <div class="row g-3 mb-4">
      ${[
        ['Total Collected', pkr(totalCollected), 'green', 'cash-stack'],
        ['Total Issued',    pkr(totalIssued),    'blue',  'receipt'],
        ['Collection Rate', collectionRate+'%',  'teal',  'percent'],
        ['Paid Challans',   totalPaid,           'purple','check-circle'],
        ['Unpaid/Overdue',  totalUnpaid,         'orange','exclamation-triangle'],
        ['Total Receipts',  payments.length,     'red',   'file-earmark'],
      ].map(([label,val,color,icon])=>`
        <div class="col-6 col-sm-4 col-lg-2">
          <div class="stat-card">
            <div class="stat-icon ${color}"><i class="bi bi-${icon}"></i></div>
            <div><div class="stat-value" style="font-size:18px">${val}</div>
              <div class="stat-label">${label}</div></div>
          </div>
        </div>`).join('')}
    </div>

    <div class="row g-3">
      <!-- Category breakdown -->
      <div class="col-lg-5">
        <div class="card">
          <div class="card-header-custom">
            <i class="bi bi-tags" style="color:var(--primary);font-size:17px"></i>
            <span class="card-title">By Fee Category</span>
          </div>
          <div style="overflow-x:auto">
            <table class="table-custom">
              <thead><tr><th>Category</th><th>Amount</th><th>Share</th></tr></thead>
              <tbody>
                ${Object.entries(categoryTotals).sort((a,b)=>b[1]-a[1]).map(([cat,amt])=>`
                  <tr>
                    <td style="font-weight:600">${cat}</td>
                    <td style="font-weight:700;color:var(--primary)">${pkr(amt)}</td>
                    <td>
                      <div style="display:flex;align-items:center;gap:8px">
                        <div style="flex:1;height:6px;background:var(--body-bg);border-radius:3px">
                          <div style="width:${totalCollected>0?((amt/totalCollected)*100).toFixed(1):0}%;height:100%;background:var(--primary);border-radius:3px"></div>
                        </div>
                        <span style="font-size:11px;color:var(--text-muted);min-width:35px">${totalCollected>0?((amt/totalCollected)*100).toFixed(1):0}%</span>
                      </div>
                    </td>
                  </tr>`).join('') || '<tr><td colspan="3" style="text-align:center;color:var(--text-muted);padding:24px">No data</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Recent payments -->
      <div class="col-lg-7">
        <div class="card">
          <div class="card-header-custom">
            <i class="bi bi-clock-history" style="color:var(--success);font-size:17px"></i>
            <span class="card-title">Filtered Payment Records</span>
            <span style="font-size:12px;color:var(--text-muted);margin-left:4px">(${payments.length})</span>
            <button class="btn-outline-custom ms-auto" style="font-size:12px" onclick="exportRptCSV()"><i class="bi bi-download"></i></button>
          </div>
          <div style="overflow-x:auto;max-height:400px">
            <table class="table-custom">
              <thead><tr><th>Receipt</th><th>Student</th><th>Amount</th><th>Mode</th><th>Date</th></tr></thead>
              <tbody>
                ${payments.slice(0,50).map(p=>{
                  const c=challans.find(x=>x.id===p.challan_id);
                  const si=getStudentInfo(c?.student_id);
                  return `<tr>
                    <td class="mono" style="font-size:11px">${p.receipt_no||'#'+p.id}</td>
                    <td style="font-size:12px"><strong>${si.name}</strong><br>
                      <span class="mono" style="font-size:10px;color:var(--primary)">${si.roll}</span></td>
                    <td style="font-weight:700;color:var(--success)">${pkr(p.amount_paid)}</td>
                    <td>${paymentModeBadge(p.payment_mode)}</td>
                    <td style="font-size:12px;color:var(--text-muted)">${fmtDate(p.payment_date)}</td>
                  </tr>`;
                }).join('') || '<tr><td colspan="5"><div class="empty-state"><i class="bi bi-inbox"></i><p>No payments match filters</p></div></td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>`;

  window._lastRptData = { payments, challans };
};

window.exportRptCSV = function() {
  const data = window._lastRptData?.payments || DB.get('payments');
  const challans = DB.get('challans');
  if (!data.length) { showToast('No data','warning'); return; }
  const headers = ['Receipt No','Challan No','Student','Roll No','Amount','Mode','Date'];
  const rows = data.map(p=>{
    const c=challans.find(x=>x.id===p.challan_id);
    const si=getStudentInfo(c?.student_id);
    return [p.receipt_no,c?.challan_no,si.name,si.roll,p.amount_paid,p.payment_mode,p.payment_date].map(v=>`"${v||''}"`).join(',');
  });
  const a=document.createElement('a');
  a.href='data:text/csv;charset=utf-8,'+encodeURIComponent([headers.join(','),...rows].join('\n'));
  a.download=`fee_collection_report_${new Date().toISOString().slice(0,10)}.csv`;
  a.click(); showToast('Report exported','success');
};

// ── REPORT: DEFAULTER LIST ────────────────────────────────────
function rptDefaulterList() {
  const el = document.getElementById('rpt-content');
  let challans = DB.get('challans');
  const today = new Date(); today.setHours(0,0,0,0);
  challans.forEach((c,i)=>{ if(c.status==='unpaid'&&new Date(c.due_date)<today) challans[i].status='overdue'; });
  DB.set('challans',challans);

  const defaulters = challans.filter(c=>c.status==='unpaid'||c.status==='overdue'||c.status==='partial');
  const students = DB.get('students');

  // Group by student
  const byStudent = {};
  defaulters.forEach(c=>{
    const key = c.student_id;
    if (!byStudent[key]) byStudent[key] = { student_id:key, challans:[], total_due:0, total_paid:0 };
    const paid = getChallanPaymentTotal(c.id);
    byStudent[key].challans.push(c);
    byStudent[key].total_due += parseFloat(c.net_amount||0);
    byStudent[key].total_paid += paid;
  });
  const sortedDefaulters = Object.values(byStudent).sort((a,b)=>(b.total_due-b.total_paid)-(a.total_due-a.total_paid));

  el.innerHTML = `
    <!-- Filter row -->
    <div class="card mb-3">
      <div class="card-body-custom">
        <div class="row g-2 align-items-end">
          <div class="col-sm-3"><label class="form-label-custom">Program</label>
            <select class="form-select-custom" id="def-prog" onchange="renderDefaulterTable()">
              <option value="">All Programs</option>
              ${DB.get('programs').map(p=>`<option value="${p.id}">${p.name}</option>`).join('')}
            </select></div>
          <div class="col-sm-3"><label class="form-label-custom">Session</label>
            <select class="form-select-custom" id="def-sess" onchange="renderDefaulterTable()">
              <option value="">All Sessions</option>
              ${DB.get('sessions').map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}
            </select></div>
          <div class="col-sm-3"><label class="form-label-custom">Status</label>
            <select class="form-select-custom" id="def-status" onchange="renderDefaulterTable()">
              <option value="">All</option>
              <option value="overdue">Overdue</option>
              <option value="unpaid">Unpaid</option>
              <option value="partial">Partial</option>
            </select></div>
          <div class="col-auto">
            <button class="btn-outline-custom" onclick="exportDefaultersCSV()"><i class="bi bi-download"></i> Export</button>
          </div>
        </div>
      </div>
    </div>

    <!-- Summary -->
    <div class="row g-3 mb-3">
      <div class="col-sm-4">
        <div class="stat-card"><div class="stat-icon red"><i class="bi bi-exclamation-triangle"></i></div>
          <div><div class="stat-value">${sortedDefaulters.length}</div>
            <div class="stat-label">Defaulter Students</div></div></div>
      </div>
      <div class="col-sm-4">
        <div class="stat-card"><div class="stat-icon orange"><i class="bi bi-currency-exchange"></i></div>
          <div><div class="stat-value" style="font-size:18px">${pkr(sortedDefaulters.reduce((s,d)=>s+(d.total_due-d.total_paid),0))}</div>
            <div class="stat-label">Total Outstanding</div></div></div>
      </div>
      <div class="col-sm-4">
        <div class="stat-card"><div class="stat-icon purple"><i class="bi bi-receipt"></i></div>
          <div><div class="stat-value">${defaulters.length}</div>
            <div class="stat-label">Unpaid Challans</div></div></div>
      </div>
    </div>

    <div class="card" id="defaulter-table-card">
      <div class="card-header-custom">
        <i class="bi bi-person-x" style="color:var(--danger);font-size:17px"></i>
        <span class="card-title">Defaulter List</span>
        <span id="def-count" style="font-size:12px;color:var(--text-muted);margin-left:4px">(${sortedDefaulters.length} students)</span>
      </div>
      <div id="defaulter-table-wrap" style="overflow-x:auto">
        <table class="table-custom">
          <thead><tr><th>Student</th><th>Roll No</th><th>Program</th><th>Session</th>
            <th>Challans</th><th>Total Due</th><th>Paid</th><th>Outstanding</th><th>Oldest Overdue</th><th>Actions</th></tr></thead>
          <tbody id="def-tbody"></tbody>
        </table>
      </div>
    </div>`;

  window._defaulterData = sortedDefaulters;
  renderDefaulterTable();
}

window.renderDefaulterTable = function() {
  let data = window._defaulterData || [];
  const progFilter = document.getElementById('def-prog')?.value;
  const sessFilter = document.getElementById('def-sess')?.value;
  const statFilter = document.getElementById('def-status')?.value;

  if (progFilter) {
    const pstu = DB.get('students').filter(s=>s.program_id==progFilter).map(s=>s.id);
    data = data.filter(d=>pstu.includes(d.student_id));
  }
  if (sessFilter) {
    const sstu = DB.get('students').filter(s=>s.session_id==sessFilter).map(s=>s.id);
    data = data.filter(d=>sstu.includes(d.student_id));
  }
  if (statFilter) data = data.filter(d=>d.challans.some(c=>c.status===statFilter));

  const tbody = document.getElementById('def-tbody');
  if (!tbody) return;
  const count = document.getElementById('def-count');
  if (count) count.textContent = `(${data.length} students)`;

  tbody.innerHTML = data.length ? data.map(d=>{
    const stu  = DB.get('students').find(x=>x.id===d.student_id);
    const a    = DB.get('applications').find(x=>x.id===stu?.application_id);
    const prog = DB.get('programs').find(p=>p.id==stu?.program_id);
    const sess = DB.get('sessions').find(s=>s.id==stu?.session_id);
    const outstanding = d.total_due - d.total_paid;
    const oldestDue = d.challans.sort((a,b)=>new Date(a.due_date)-new Date(b.due_date))[0]?.due_date;
    const daysOverdue = oldestDue ? Math.floor((new Date()-new Date(oldestDue))/(1000*60*60*24)) : 0;
    return `<tr style="${outstanding>0?'background:#fff5f5':''}">
      <td><strong style="font-size:13px">${a?.full_name||'—'}</strong><br>
        <span style="font-size:11px;color:var(--text-muted)">${a?.phone||''}</span></td>
      <td class="mono" style="font-weight:700;color:var(--primary)">${stu?.roll_no||'—'}</td>
      <td style="font-size:12px">${prog?.code||'—'}</td>
      <td style="font-size:12px">${sess?.name||'—'}</td>
      <td style="font-weight:700">${d.challans.length}</td>
      <td style="font-weight:700">${pkr(d.total_due)}</td>
      <td style="color:var(--success);font-weight:600">${pkr(d.total_paid)}</td>
      <td style="font-weight:800;color:var(--danger)">${pkr(outstanding)}</td>
      <td style="${daysOverdue>30?'color:var(--danger);font-weight:700':'font-size:12px;color:var(--text-muted)'}">
        ${fmtDate(oldestDue)}<br><span style="font-size:10px">(${daysOverdue} days)</span></td>
      <td>
        <button class="btn-primary-custom" style="font-size:11px;padding:4px 10px"
          onclick="openPaymentForm(${d.challans[0]?.id})">
          <i class="bi bi-cash-coin"></i> Pay
        </button>
      </td>
    </tr>`;
  }).join('')
  : `<tr><td colspan="10"><div class="empty-state"><i class="bi bi-check-circle" style="color:var(--success)"></i><p>No defaulters! All fees up to date.</p></div></td></tr>`;
};

window.exportDefaultersCSV = function() {
  const data = window._defaulterData || [];
  if (!data.length) { showToast('No defaulters to export','warning'); return; }
  const headers = ['Student Name','Roll No','Program','Session','Challans','Total Due','Total Paid','Outstanding'];
  const rows = data.map(d=>{
    const stu=DB.get('students').find(x=>x.id===d.student_id);
    const a=DB.get('applications').find(x=>x.id===stu?.application_id);
    const prog=DB.get('programs').find(p=>p.id==stu?.program_id);
    const sess=DB.get('sessions').find(s=>s.id==stu?.session_id);
    return [a?.full_name,stu?.roll_no,prog?.code,sess?.name,d.challans.length,d.total_due,d.total_paid,(d.total_due-d.total_paid).toFixed(0)].map(v=>`"${v||''}"`).join(',');
  });
  const el=document.createElement('a');
  el.href='data:text/csv;charset=utf-8,'+encodeURIComponent([headers.join(','),...rows].join('\n'));
  el.download=`defaulters_${new Date().toISOString().slice(0,10)}.csv`;
  el.click(); showToast('Defaulter list exported','success');
};

// ── REPORT: PROGRAM-WISE ──────────────────────────────────────
function rptProgramWise() {
  const programs = DB.get('programs');
  const students = DB.get('students');
  const challans = DB.get('challans');
  const payments = DB.get('payments');

  const el = document.getElementById('rpt-content');
  el.innerHTML = `
    <div class="card">
      <div class="card-header-custom">
        <i class="bi bi-bar-chart" style="color:var(--primary);font-size:17px"></i>
        <span class="card-title">Program-wise Fee Analysis</span>
        <button class="btn-outline-custom ms-auto" onclick="exportProgramWiseCSV()"><i class="bi bi-download"></i> Export</button>
      </div>
      <div style="overflow-x:auto">
        <table class="table-custom">
          <thead>
            <tr><th>Program</th><th>Students</th><th>Challans</th><th>Total Issued</th>
              <th>Collected</th><th>Outstanding</th><th>Collection %</th><th>Paid</th><th>Overdue</th></tr>
          </thead>
          <tbody>
            ${programs.map(prog=>{
              const progStudents = students.filter(s=>s.program_id===prog.id);
              const progChallans = challans.filter(c=>progStudents.find(s=>s.id===c.student_id));
              const totalIssued  = progChallans.reduce((s,c)=>s+parseFloat(c.net_amount||0),0);
              const totalPaid    = payments.filter(p=>progChallans.find(c=>c.id===p.challan_id)).reduce((s,p)=>s+parseFloat(p.amount_paid||0),0);
              const outstanding  = totalIssued - totalPaid;
              const paidCount    = progChallans.filter(c=>c.status==='paid').length;
              const overdueCount = progChallans.filter(c=>c.status==='overdue').length;
              const rate = totalIssued>0?((totalPaid/totalIssued)*100).toFixed(1):0;
              return `<tr>
                <td><strong>${prog.name}</strong><br><span class="mono" style="font-size:11px;color:var(--text-muted)">${prog.code}</span></td>
                <td style="font-weight:700">${progStudents.length}</td>
                <td>${progChallans.length}</td>
                <td style="font-weight:600">${pkr(totalIssued)}</td>
                <td style="font-weight:700;color:var(--success)">${pkr(totalPaid)}</td>
                <td style="font-weight:700;color:var(--danger)">${pkr(outstanding)}</td>
                <td>
                  <div style="display:flex;align-items:center;gap:8px">
                    <div style="width:60px;height:6px;background:var(--body-bg);border-radius:3px">
                      <div style="width:${rate}%;height:100%;background:${rate>=80?'var(--success)':rate>=50?'var(--warning)':'var(--danger)'};border-radius:3px"></div>
                    </div>
                    <strong style="color:${rate>=80?'var(--success)':rate>=50?'var(--warning)':'var(--danger)'}">${rate}%</strong>
                  </div>
                </td>
                <td style="color:var(--success);font-weight:600">${paidCount}</td>
                <td style="color:var(--danger);font-weight:600">${overdueCount}</td>
              </tr>`;
            }).join('')}
            <tfoot>
              <tr style="background:var(--primary-light);font-weight:800">
                <td>TOTAL</td>
                <td>${students.length}</td>
                <td>${challans.length}</td>
                <td>${pkr(challans.reduce((s,c)=>s+parseFloat(c.net_amount||0),0))}</td>
                <td style="color:var(--success)">${pkr(payments.reduce((s,p)=>s+parseFloat(p.amount_paid||0),0))}</td>
                <td style="color:var(--danger)">${pkr(challans.reduce((s,c)=>s+parseFloat(c.net_amount||0),0)-payments.reduce((s,p)=>s+parseFloat(p.amount_paid||0),0))}</td>
                <td colspan="3"></td>
              </tr>
            </tfoot>
          </tbody>
        </table>
      </div>
    </div>`;

  window._progWiseData = programs.map(prog=>{
    const progStudents=students.filter(s=>s.program_id===prog.id);
    const progChallans=challans.filter(c=>progStudents.find(s=>s.id===c.student_id));
    const totalIssued=progChallans.reduce((s,c)=>s+parseFloat(c.net_amount||0),0);
    const totalPaid=payments.filter(p=>progChallans.find(c=>c.id===p.challan_id)).reduce((s,p)=>s+parseFloat(p.amount_paid||0),0);
    return { name:prog.name, code:prog.code, students:progStudents.length, challans:progChallans.length, totalIssued, totalPaid, outstanding:(totalIssued-totalPaid) };
  });
}

window.exportProgramWiseCSV = function() {
  const data = window._progWiseData||[];
  if (!data.length) { showToast('No data','warning'); return; }
  const headers=['Program','Code','Students','Challans','Total Issued','Collected','Outstanding'];
  const rows=data.map(d=>[d.name,d.code,d.students,d.challans,d.totalIssued.toFixed(0),d.totalPaid.toFixed(0),d.outstanding.toFixed(0)].map(v=>`"${v}"`).join(','));
  const a=document.createElement('a');
  a.href='data:text/csv;charset=utf-8,'+encodeURIComponent([headers.join(','),...rows].join('\n'));
  a.download=`program_analysis_${new Date().toISOString().slice(0,10)}.csv`;
  a.click(); showToast('Exported','success');
};

// ── REPORT: PAYMENT MODE ──────────────────────────────────────
function rptPaymentMode() {
  const payments = DB.get('payments');
  const modes = ['cash','bank_deposit','online','cheque','easypaisa','jazzcash'];
  const modeData = modes.map(m=>({
    mode:m, count:payments.filter(p=>p.payment_mode===m).length,
    total:payments.filter(p=>p.payment_mode===m).reduce((s,p)=>s+parseFloat(p.amount_paid||0),0)
  })).filter(d=>d.count>0);
  const grandTotal = payments.reduce((s,p)=>s+parseFloat(p.amount_paid||0),0);

  document.getElementById('rpt-content').innerHTML = `
    <div class="row g-3">
      ${modeData.sort((a,b)=>b.total-a.total).map(d=>{
        const share = grandTotal>0?((d.total/grandTotal)*100).toFixed(1):0;
        return `
        <div class="col-sm-6 col-lg-4">
          <div class="stat-card">
            <div class="stat-icon blue"><i class="bi bi-credit-card"></i></div>
            <div style="flex:1">
              <div style="font-weight:800;font-size:15px;text-transform:capitalize">${d.mode.replace(/_/g,' ')}</div>
              <div style="font-size:22px;font-weight:800;color:var(--primary);margin:4px 0">${pkr(d.total)}</div>
              <div style="font-size:12px;color:var(--text-muted)">${d.count} payments · ${share}% share</div>
              <div style="margin-top:8px;height:6px;background:var(--body-bg);border-radius:3px">
                <div style="width:${share}%;height:100%;background:var(--primary);border-radius:3px"></div>
              </div>
            </div>
          </div>
        </div>`;
      }).join('') || '<div class="col-12"><div class="empty-state"><i class="bi bi-credit-card"></i><p>No payments recorded</p></div></div>'}
    </div>`;
}

// ── REPORT: MONTHLY TREND ─────────────────────────────────────
function rptMonthlyTrend() {
  const payments = DB.get('payments');
  const challans = DB.get('challans');

  // Group by month
  const byMonth = {};
  payments.forEach(p=>{
    const key = p.payment_date?.slice(0,7);
    if (key) { byMonth[key]=(byMonth[key]||{ collected:0, count:0 }); byMonth[key].collected+=parseFloat(p.amount_paid||0); byMonth[key].count++; }
  });
  challans.forEach(c=>{
    const key = c.due_date?.slice(0,7);
    if (key) { byMonth[key]=byMonth[key]||{ collected:0, count:0 }; byMonth[key].issued=(byMonth[key].issued||0)+parseFloat(c.net_amount||0); }
  });

  const months = Object.keys(byMonth).sort();
  const maxVal = Math.max(...months.map(m=>Math.max(byMonth[m].collected||0, byMonth[m].issued||0)),1);

  document.getElementById('rpt-content').innerHTML = `
    <div class="card">
      <div class="card-header-custom">
        <i class="bi bi-graph-up" style="color:var(--primary);font-size:17px"></i>
        <span class="card-title">Monthly Collection Trend</span>
      </div>
      <div class="card-body-custom">
        ${months.length ? `
          <!-- Bar chart -->
          <div style="display:flex;align-items:flex-end;gap:12px;height:200px;margin-bottom:16px;padding:0 8px">
            ${months.slice(-12).map(m=>{
              const d=byMonth[m];
              const collH = Math.round(((d.collected||0)/maxVal)*180);
              const issuH = Math.round(((d.issued||0)/maxVal)*180);
              return `<div style="flex:1;display:flex;flex-direction:column;align-items:center;gap:4px">
                <div style="font-size:10px;color:var(--text-muted);font-weight:600">${pkr(d.collected||0).replace('₨ ','')}</div>
                <div style="width:100%;display:flex;gap:2px;align-items:flex-end;height:180px">
                  <div style="flex:1;height:${issuH}px;background:var(--border);border-radius:4px 4px 0 0" title="Issued: ${pkr(d.issued||0)}"></div>
                  <div style="flex:1;height:${collH}px;background:var(--primary);border-radius:4px 4px 0 0" title="Collected: ${pkr(d.collected||0)}"></div>
                </div>
                <div style="font-size:10px;color:var(--text-muted)">${m.slice(5)}/</div>
                <div style="font-size:9px;color:var(--text-muted)">${m.slice(0,4)}</div>
              </div>`;
            }).join('')}
          </div>
          <div style="display:flex;gap:16px;justify-content:center">
            <div style="display:flex;align-items:center;gap:6px;font-size:12px">
              <div style="width:14px;height:14px;background:var(--border);border-radius:3px"></div> Issued (Challans)
            </div>
            <div style="display:flex;align-items:center;gap:6px;font-size:12px">
              <div style="width:14px;height:14px;background:var(--primary);border-radius:3px"></div> Collected (Payments)
            </div>
          </div>
          <hr style="margin:16px 0;border-color:var(--border)">
          <!-- Table -->
          <table class="table-custom">
            <thead><tr><th>Month</th><th>Issued</th><th>Collected</th><th>Outstanding</th><th>Collection Rate</th><th>Receipts</th></tr></thead>
            <tbody>
              ${months.slice().reverse().map(m=>{
                const d=byMonth[m];
                const issued=d.issued||0; const coll=d.collected||0;
                const rate=issued>0?((coll/issued)*100).toFixed(1):100;
                return `<tr>
                  <td style="font-weight:600">${m}</td>
                  <td>${pkr(issued)}</td>
                  <td style="color:var(--success);font-weight:700">${pkr(coll)}</td>
                  <td style="color:${issued-coll>0?'var(--danger)':'var(--success)'};font-weight:600">${pkr(issued-coll)}</td>
                  <td><strong style="color:${rate>=80?'var(--success)':rate>=50?'var(--warning)':'var(--danger)'}">${rate}%</strong></td>
                  <td>${d.count||0}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>` : `<div class="empty-state"><i class="bi bi-graph-up"></i><p>No data available yet</p></div>`}
      </div>
    </div>`;
}

// ── REPORT: STUDENT LEDGER ────────────────────────────────────
function rptStudentLedger() {
  document.getElementById('rpt-content').innerHTML = `
    <div class="card">
      <div class="card-body-custom">
        <div class="row g-2 align-items-end">
          <div class="col-sm-6">
            <label class="form-label-custom">Select Student</label>
            <select class="form-select-custom" id="sl-student" onchange="loadStudentLedger()">
              <option value="">Choose a student…</option>${studentOptions()}
            </select>
          </div>
          <div class="col-auto">
            <button class="btn-outline-custom" onclick="exportStudentLedger()"><i class="bi bi-download"></i> Export</button>
          </div>
        </div>
      </div>
    </div>
    <div id="sl-output" class="mt-3"></div>`;
}

window.loadStudentLedger = function() {
  const stuId = document.getElementById('sl-student')?.value;
  const el = document.getElementById('sl-output');
  if (!stuId || !el) return;

  const stu = DB.get('students').find(x=>x.id==stuId);
  const a   = DB.get('applications').find(x=>x.id===stu?.application_id);
  const prog= DB.get('programs').find(p=>p.id==stu?.program_id);
  const sess= DB.get('sessions').find(s=>s.id==stu?.session_id);
  const challans  = DB.get('challans').filter(c=>c.student_id==stuId);
  const payments  = DB.get('payments');
  const concessions = DB.get('student_concessions').filter(c=>c.student_id==stuId);
  const totalIssued = challans.reduce((s,c)=>s+parseFloat(c.net_amount||0),0);
  const totalPaid   = payments.filter(p=>challans.find(c=>c.id===p.challan_id)).reduce((s,p)=>s+parseFloat(p.amount_paid||0),0);
  const totalConc   = concessions.reduce((s,c)=>s+parseFloat(c.applied_amount||0),0);

  el.innerHTML = `
    <div class="card">
      <div style="background:var(--primary);color:#fff;padding:16px 20px;border-radius:12px 12px 0 0;display:flex;justify-content:space-between;align-items:center">
        <div>
          <div style="font-size:16px;font-weight:800">STUDENT LEDGER</div>
          <div style="font-size:12px;opacity:.8">${a?.full_name||'—'} · ${stu?.roll_no||'—'}</div>
        </div>
        <div style="text-align:right;font-size:12px;opacity:.8">
          <div>${prog?.name||'—'}</div><div>${sess?.name||'—'}</div>
        </div>
      </div>
      <div class="card-body-custom">
        <div class="row g-3 mb-3">
          <div class="col-sm-3"><div class="stat-card"><div class="stat-icon blue"><i class="bi bi-receipt"></i></div>
            <div><div class="stat-value">${challans.length}</div><div class="stat-label">Total Challans</div></div></div></div>
          <div class="col-sm-3"><div class="stat-card"><div class="stat-icon orange"><i class="bi bi-cash-stack"></i></div>
            <div><div class="stat-value" style="font-size:16px">${pkr(totalIssued)}</div><div class="stat-label">Total Issued</div></div></div></div>
          <div class="col-sm-3"><div class="stat-card"><div class="stat-icon green"><i class="bi bi-check-circle"></i></div>
            <div><div class="stat-value" style="font-size:16px">${pkr(totalPaid)}</div><div class="stat-label">Total Paid</div></div></div></div>
          <div class="col-sm-3"><div class="stat-card"><div class="stat-icon red"><i class="bi bi-exclamation"></i></div>
            <div><div class="stat-value" style="font-size:16px">${pkr(totalIssued-totalPaid)}</div><div class="stat-label">Outstanding</div></div></div></div>
        </div>
        ${concessions.length?`<div style="background:#d1fae5;border-radius:8px;padding:10px 14px;margin-bottom:12px;font-size:13px">
          <strong style="color:#065f46"><i class="bi bi-percent"></i> Total Concessions Applied: ${pkr(totalConc)}</strong></div>`:''}
        <table class="table-custom">
          <thead><tr><th>Challan No</th><th>Type</th><th>Items</th><th>Gross</th><th>Disc</th><th>Fine</th><th>Net</th><th>Paid</th><th>Balance</th><th>Due</th><th>Status</th></tr></thead>
          <tbody>
            ${challans.sort((a,b)=>new Date(a.due_date)-new Date(b.due_date)).map(c=>{
              const cpaid=getChallanPaymentTotal(c.id);
              const bal=parseFloat(c.net_amount||0)-cpaid;
              const items=DB.get('challan_items').filter(i=>i.challan_id===c.id).map(i=>getCategoryName(i.category_id)).join(', ');
              return `<tr style="${bal>0&&c.status!=='cancelled'?'background:#fff9f9':''}">
                <td class="mono" style="font-size:11px;font-weight:700;color:var(--primary)">${c.challan_no}</td>
                <td style="font-size:11px">${c.type}</td>
                <td style="font-size:11px;color:var(--text-muted);max-width:120px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${items}</td>
                <td>${pkr(c.gross_amount)}</td>
                <td style="color:var(--success)">${c.discount>0?'-'+pkr(c.discount):'—'}</td>
                <td style="color:var(--danger)">${c.fine_amount>0?'+'+pkr(c.fine_amount):'—'}</td>
                <td style="font-weight:700">${pkr(c.net_amount)}</td>
                <td style="color:var(--success);font-weight:600">${pkr(cpaid)}</td>
                <td style="font-weight:700;color:${bal>0?'var(--danger)':'var(--success)'}">${pkr(bal)}</td>
                <td style="font-size:11px;${new Date(c.due_date)<new Date()&&c.status!=='paid'?'color:var(--danger);font-weight:700':''}">${fmtDate(c.due_date)}</td>
                <td>${challanStatusBadge(c.status)}</td>
              </tr>`;
            }).join('') || '<tr><td colspan="11"><div class="empty-state" style="padding:24px"><i class="bi bi-inbox"></i><p>No challans</p></div></td></tr>'}
          </tbody>
          <tfoot>
            <tr style="background:var(--primary-light);font-weight:800">
              <td colspan="6">TOTAL</td>
              <td>${pkr(totalIssued)}</td>
              <td style="color:var(--success)">${pkr(totalPaid)}</td>
              <td style="color:${totalIssued-totalPaid>0?'var(--danger)':'var(--success)'}">${pkr(totalIssued-totalPaid)}</td>
              <td colspan="2"></td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>`;
  window._currentLedgerStudentId = stuId;
};

window.exportStudentLedger = function() {
  const stuId = window._currentLedgerStudentId;
  if (!stuId) { showToast('Select a student first','warning'); return; }
  const stu = DB.get('students').find(x=>x.id==stuId);
  const a   = DB.get('applications').find(x=>x.id===stu?.application_id);
  const challans = DB.get('challans').filter(c=>c.student_id==stuId);
  const payments = DB.get('payments');
  const headers=['Challan No','Type','Net Amount','Paid','Balance','Due Date','Status'];
  const rows=challans.map(c=>{
    const paid=getChallanPaymentTotal(c.id);
    return [c.challan_no,c.type,c.net_amount,paid.toFixed(0),(parseFloat(c.net_amount||0)-paid).toFixed(0),c.due_date,c.status].map(v=>`"${v||''}"`).join(',');
  });
  const el=document.createElement('a');
  el.href='data:text/csv;charset=utf-8,'+encodeURIComponent([`"Student Ledger — ${a?.full_name} (${stu?.roll_no})"`,headers.join(','),...rows].join('\n'));
  el.download=`ledger_${stu?.roll_no}_${new Date().toISOString().slice(0,10)}.csv`;
  el.click(); showToast('Ledger exported','success');
};