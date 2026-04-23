// ============================================================
//  ACCOUNTS MODULE — accounts.js
//  Covers:
//    1. Chart of Accounts (recursive parent/child tree)
//    2. Expense Categories (independent parent/child tree)
//    3. Fiscal Years
//    4. Expense Vouchers
//    5. Income Records
//    6. Journal Entries (double-entry)
//    7. Budget Heads
//    8. Reports: Trial Balance, Income Statement,
//               Balance Sheet, Expense Analysis,
//               Budget vs Actual, Category-wise Expense
// ============================================================

// ── SEED DEFAULTS ─────────────────────────────────────────────
(function seedAccountsDefaults() {

  if (!DB.get('account_types').length) {
    DB.set('account_types', [
      { id:1, name:'Asset',     nature:'balance_sheet',     normal_balance:'debit'  },
      { id:2, name:'Liability', nature:'balance_sheet',     normal_balance:'credit' },
      { id:3, name:'Equity',    nature:'balance_sheet',     normal_balance:'credit' },
      { id:4, name:'Income',    nature:'income_statement',  normal_balance:'credit' },
      { id:5, name:'Expense',   nature:'income_statement',  normal_balance:'debit'  },
    ]);
  }

  if (!DB.get('accounts').length) {
    DB.set('accounts', [
      // Assets
      { id:100, parent_id:null, type_id:1, code:'1000', name:'Assets',               depth:0, is_leaf:false, is_active:true },
      { id:101, parent_id:100,  type_id:1, code:'1100', name:'Current Assets',        depth:1, is_leaf:false, is_active:true },
      { id:102, parent_id:101,  type_id:1, code:'1101', name:'Cash in Hand',           depth:2, is_leaf:true,  is_active:true },
      { id:103, parent_id:101,  type_id:1, code:'1102', name:'Bank Account — HBL',     depth:2, is_leaf:true,  is_active:true },
      { id:104, parent_id:101,  type_id:1, code:'1103', name:'Bank Account — MCB',     depth:2, is_leaf:true,  is_active:true },
      { id:105, parent_id:101,  type_id:1, code:'1104', name:'Accounts Receivable',    depth:2, is_leaf:true,  is_active:true },
      { id:106, parent_id:100,  type_id:1, code:'1200', name:'Fixed Assets',           depth:1, is_leaf:false, is_active:true },
      { id:107, parent_id:106,  type_id:1, code:'1201', name:'Furniture & Fixtures',   depth:2, is_leaf:true,  is_active:true },
      { id:108, parent_id:106,  type_id:1, code:'1202', name:'Computers & Equipment',  depth:2, is_leaf:true,  is_active:true },
      // Liabilities
      { id:200, parent_id:null, type_id:2, code:'2000', name:'Liabilities',            depth:0, is_leaf:false, is_active:true },
      { id:201, parent_id:200,  type_id:2, code:'2100', name:'Current Liabilities',    depth:1, is_leaf:false, is_active:true },
      { id:202, parent_id:201,  type_id:2, code:'2101', name:'Accounts Payable',       depth:2, is_leaf:true,  is_active:true },
      { id:203, parent_id:201,  type_id:2, code:'2102', name:'Security Deposits Held', depth:2, is_leaf:true,  is_active:true },
      // Equity
      { id:300, parent_id:null, type_id:3, code:'3000', name:'Equity',                 depth:0, is_leaf:false, is_active:true },
      { id:301, parent_id:300,  type_id:3, code:'3100', name:'Retained Earnings',      depth:1, is_leaf:true,  is_active:true },
      { id:302, parent_id:300,  type_id:3, code:'3200', name:'Capital',                depth:1, is_leaf:true,  is_active:true },
      // Income
      { id:400, parent_id:null, type_id:4, code:'4000', name:'Income',                 depth:0, is_leaf:false, is_active:true },
      { id:401, parent_id:400,  type_id:4, code:'4100', name:'Fee Income',             depth:1, is_leaf:true,  is_active:true },
      { id:402, parent_id:400,  type_id:4, code:'4200', name:'Exam Fee Income',        depth:1, is_leaf:true,  is_active:true },
      { id:403, parent_id:400,  type_id:4, code:'4300', name:'Miscellaneous Income',   depth:1, is_leaf:true,  is_active:true },
      { id:404, parent_id:400,  type_id:4, code:'4400', name:'Donation Income',        depth:1, is_leaf:true,  is_active:true },
      // Expenses
      { id:500, parent_id:null, type_id:5, code:'5000', name:'Expenses',               depth:0, is_leaf:false, is_active:true },
      { id:501, parent_id:500,  type_id:5, code:'5100', name:'Salaries & Wages',       depth:1, is_leaf:false, is_active:true },
      { id:502, parent_id:501,  type_id:5, code:'5101', name:'Teaching Staff Salary',  depth:2, is_leaf:true,  is_active:true },
      { id:503, parent_id:501,  type_id:5, code:'5102', name:'Admin Staff Salary',     depth:2, is_leaf:true,  is_active:true },
      { id:504, parent_id:500,  type_id:5, code:'5200', name:'Utilities',              depth:1, is_leaf:false, is_active:true },
      { id:505, parent_id:504,  type_id:5, code:'5201', name:'Electricity',            depth:2, is_leaf:true,  is_active:true },
      { id:506, parent_id:504,  type_id:5, code:'5202', name:'Gas',                    depth:2, is_leaf:true,  is_active:true },
      { id:507, parent_id:504,  type_id:5, code:'5203', name:'Internet & Telecom',     depth:2, is_leaf:true,  is_active:true },
      { id:508, parent_id:500,  type_id:5, code:'5300', name:'Administrative',         depth:1, is_leaf:false, is_active:true },
      { id:509, parent_id:508,  type_id:5, code:'5301', name:'Stationery & Printing',  depth:2, is_leaf:true,  is_active:true },
      { id:510, parent_id:508,  type_id:5, code:'5302', name:'Rent',                   depth:2, is_leaf:true,  is_active:true },
      { id:511, parent_id:508,  type_id:5, code:'5303', name:'Repairs & Maintenance',  depth:2, is_leaf:true,  is_active:true },
      { id:512, parent_id:500,  type_id:5, code:'5400', name:'Academic Expenses',      depth:1, is_leaf:false, is_active:true },
      { id:513, parent_id:512,  type_id:5, code:'5401', name:'Books & Materials',      depth:2, is_leaf:true,  is_active:true },
      { id:514, parent_id:512,  type_id:5, code:'5402', name:'Lab Consumables',        depth:2, is_leaf:true,  is_active:true },
    ]);
  }

  if (!DB.get('expense_categories').length) {
    DB.set('expense_categories', [
      { id:1,  parent_id:null, account_id:null, name:'Operating Expenses',   code:'OPX',      depth:0, is_leaf:false, is_active:true },
      { id:2,  parent_id:1,    account_id:null, name:'Salaries',             code:'OPX-SAL',  depth:1, is_leaf:false, is_active:true },
      { id:3,  parent_id:2,    account_id:502,  name:'Teaching Salary',      code:'OPX-SAL-T',depth:2, is_leaf:true,  is_active:true },
      { id:4,  parent_id:2,    account_id:503,  name:'Admin Salary',         code:'OPX-SAL-A',depth:2, is_leaf:true,  is_active:true },
      { id:5,  parent_id:1,    account_id:null, name:'Utilities',            code:'OPX-UTL',  depth:1, is_leaf:false, is_active:true },
      { id:6,  parent_id:5,    account_id:505,  name:'Electricity Bill',     code:'OPX-UTL-E',depth:2, is_leaf:true,  is_active:true },
      { id:7,  parent_id:5,    account_id:506,  name:'Gas Bill',             code:'OPX-UTL-G',depth:2, is_leaf:true,  is_active:true },
      { id:8,  parent_id:5,    account_id:507,  name:'Internet Bill',        code:'OPX-UTL-I',depth:2, is_leaf:true,  is_active:true },
      { id:9,  parent_id:1,    account_id:null, name:'Administrative',       code:'OPX-ADM',  depth:1, is_leaf:false, is_active:true },
      { id:10, parent_id:9,    account_id:509,  name:'Stationery',           code:'OPX-ADM-S',depth:2, is_leaf:true,  is_active:true },
      { id:11, parent_id:9,    account_id:510,  name:'Rent',                 code:'OPX-ADM-R',depth:2, is_leaf:true,  is_active:true },
      { id:12, parent_id:9,    account_id:511,  name:'Repairs',              code:'OPX-ADM-M',depth:2, is_leaf:true,  is_active:true },
      { id:13, parent_id:null, account_id:null, name:'Academic Expenses',    code:'ACX',      depth:0, is_leaf:false, is_active:true },
      { id:14, parent_id:13,   account_id:513,  name:'Books & Materials',    code:'ACX-BKS',  depth:1, is_leaf:true,  is_active:true },
      { id:15, parent_id:13,   account_id:514,  name:'Lab Consumables',      code:'ACX-LAB',  depth:1, is_leaf:true,  is_active:true },
    ]);
  }

  if (!DB.get('fiscal_years').length) {
    const y = new Date().getFullYear();
    DB.set('fiscal_years', [
      { id:1, label:`FY ${y-1}-${String(y).slice(2)}`, start_date:`${y-1}-07-01`, end_date:`${y}-06-30`, is_current:false, is_closed:false },
      { id:2, label:`FY ${y}-${String(y+1).slice(2)}`, start_date:`${y}-07-01`,   end_date:`${y+1}-06-30`, is_current:true,  is_closed:false },
    ]);
  }

})();

// ── SHARED ACCOUNT HELPERS ────────────────────────────────────
function getAccountName(id) {
  const a = DB.get('accounts').find(x => x.id == id);
  return a ? `${a.code} — ${a.name}` : '—';
}
function getAccountShortName(id) {
  const a = DB.get('accounts').find(x => x.id == id);
  return a ? a.name : '—';
}
function getTypeName(id) {
  const t = DB.get('account_types').find(x => x.id == id);
  return t ? t.name : '—';
}
function getFYName(id) {
  const f = DB.get('fiscal_years').find(x => x.id == id);
  return f ? f.label : '—';
}
function getCurrentFY() {
  return DB.get('fiscal_years').find(x => x.is_current) || DB.get('fiscal_years')[0] || null;
}
function getFYOptions(selectedId) {
  return DB.get('fiscal_years').map(f =>
    `<option value="${f.id}" ${f.id==selectedId?'selected':''}>${f.label}${f.is_current?' (Current)':''}</option>`
  ).join('');
}
function getLeafAccountOptions(selectedId, typeFilter) {
  let accounts = DB.get('accounts').filter(a => a.is_leaf && a.is_active);
  if (typeFilter) accounts = accounts.filter(a => a.type_id == typeFilter);
  return accounts.map(a =>
    `<option value="${a.id}" ${a.id==selectedId?'selected':''}>[${a.code}] ${a.name}</option>`
  ).join('');
}
function getAllAccountOptions(selectedId) {
  return DB.get('accounts').filter(a => a.is_active).map(a =>
    `<option value="${a.id}" ${a.id==selectedId?'selected':''}>${'&nbsp;'.repeat(a.depth*3)}[${a.code}] ${a.name}${a.is_leaf?'':' ▾'}</option>`
  ).join('');
}
function getCategoryTree(parentId = null, indent = 0) {
  const cats = DB.get('expense_categories').filter(c => c.parent_id == parentId);
  let opts = '';
  cats.forEach(c => {
    opts += `<option value="${c.id}" ${c.is_leaf?'':'disabled'}
      style="padding-left:${indent*12}px;color:${c.is_leaf?'inherit':'#94a3b8'}">
      ${'— '.repeat(indent)}${c.name}${c.is_leaf?'':' (group)'}
    </option>`;
    opts += getCategoryTree(c.id, indent + 1);
  });
  return opts;
}
function getCatName(id) {
  const c = DB.get('expense_categories').find(x => x.id == id);
  return c ? c.name : '—';
}
function fmtMoney(v) {
  return '₨ ' + parseFloat(v||0).toLocaleString('en-PK', { minimumFractionDigits:0, maximumFractionDigits:0 });
}
function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-PK', { day:'2-digit', month:'short', year:'numeric' });
}
function fmtDateTime(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-PK', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
}
function infoRow(label, value) {
  if (value === null || value === undefined || value === '') return '';
  return `<div style="display:flex;gap:8px;margin-bottom:7px;font-size:13px">
    <span style="color:var(--text-muted);min-width:130px;flex-shrink:0;font-size:12px">${label}</span>
    <span style="font-weight:500;flex:1">${value}</span></div>`;
}
function nextEntryNo(prefix) {
  const entries = DB.get('journal_entries');
  const seq = String(entries.length + 1).padStart(4, '0');
  return `${prefix}-${new Date().getFullYear()}-${seq}`;
}
function nextVoucherNo() { return nextEntryNo('EV'); }
function nextJVNo()      { return nextEntryNo('JV'); }
function nextIRNo()      { return nextEntryNo('IR'); }


// ══════════════════════════════════════════════════════════════
//  1. CHART OF ACCOUNTS
// ══════════════════════════════════════════════════════════════
let coaFilter = { search:'', type:'', active:'' };

window.init_chart_of_accounts = function () {
  document.getElementById('chart-of-accounts-root').innerHTML = `
    <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
      <div>
        <h5 style="font-weight:800;margin:0">Chart of Accounts</h5>
        <div style="font-size:12px;color:var(--text-muted)">Double-entry account tree — unlimited depth parent/child hierarchy</div>
      </div>
      <div class="d-flex gap-2">
        <button class="btn-outline-custom" onclick="exportCOACSV()"><i class="bi bi-download"></i> Export</button>
        <button class="btn-primary-custom" onclick="openAccountForm()"><i class="bi bi-plus-lg"></i> Add Account</button>
      </div>
    </div>

    <!-- Type summary pills -->
    <div class="d-flex gap-2 flex-wrap mb-3" id="coa-type-pills"></div>

    <!-- Filters -->
    <div class="card mb-3">
      <div class="card-body-custom">
        <div class="row g-2 align-items-end">
          <div class="col-sm-4 col-lg-3">
            <label class="form-label-custom">Search</label>
            <div class="search-wrap"><i class="bi bi-search"></i>
              <input type="text" class="form-control-custom" id="coa-search" placeholder="Code, name…" oninput="renderCOATable()">
            </div>
          </div>
          <div class="col-sm-3 col-lg-2">
            <label class="form-label-custom">Account Type</label>
            <select class="form-select-custom" id="coa-type" onchange="renderCOATable()">
              <option value="">All Types</option>
              ${DB.get('account_types').map(t => `<option value="${t.id}">${t.name}</option>`).join('')}
            </select>
          </div>
          <div class="col-sm-3 col-lg-2">
            <label class="form-label-custom">Nature</label>
            <select class="form-select-custom" id="coa-nature" onchange="renderCOATable()">
              <option value="">All</option>
              <option value="balance_sheet">Balance Sheet</option>
              <option value="income_statement">Income Statement</option>
            </select>
          </div>
          <div class="col-sm-3 col-lg-2">
            <label class="form-label-custom">Leaf Only</label>
            <select class="form-select-custom" id="coa-leaf" onchange="renderCOATable()">
              <option value="">All</option>
              <option value="1">Postable (Leaf)</option>
              <option value="0">Group Only</option>
            </select>
          </div>
          <div class="col-sm-3 col-lg-2">
            <label class="form-label-custom">Status</label>
            <select class="form-select-custom" id="coa-active" onchange="renderCOATable()">
              <option value="">All</option>
              <option value="1">Active</option>
              <option value="0">Inactive</option>
            </select>
          </div>
          <div class="col-auto">
            <button class="btn-outline-custom" onclick="clearCOAFilters()"><i class="bi bi-x-circle"></i> Clear</button>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header-custom">
        <i class="bi bi-diagram-3" style="color:var(--primary);font-size:17px"></i>
        <span class="card-title">Account Tree</span>
        <span id="coa-count" style="font-size:12px;color:var(--text-muted);margin-left:4px"></span>
        <div class="ms-auto d-flex gap-2">
          <button class="btn-outline-custom" style="font-size:12px;padding:5px 10px" onclick="toggleCOAExpand()">
            <i class="bi bi-arrows-expand" id="coa-expand-icon"></i> <span id="coa-expand-label">Expand All</span>
          </button>
        </div>
      </div>
      <div style="overflow-x:auto">
        <table class="table-custom" id="coa-table">
          <thead>
            <tr>
              <th style="min-width:280px">Account Name</th>
              <th>Code</th>
              <th>Type</th>
              <th>Normal Balance</th>
              <th>Parent</th>
              <th>Postable</th>
              <th>Balance</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody id="coa-table-body"></tbody>
        </table>
      </div>
    </div>`;

  renderCOATypePills();
  renderCOATable();
};

let coaExpanded = false;
window.toggleCOAExpand = function() {
  coaExpanded = !coaExpanded;
  document.getElementById('coa-expand-label').textContent = coaExpanded ? 'Collapse All' : 'Expand All';
  document.getElementById('coa-expand-icon').className = coaExpanded ? 'bi bi-arrows-collapse' : 'bi bi-arrows-expand';
  renderCOATable();
};

function renderCOATypePills() {
  const accounts = DB.get('accounts');
  const types    = DB.get('account_types');
  let html = `<span class="filter-pill active" onclick="document.getElementById('coa-type').value='';renderCOATable()">
    All <strong>${accounts.length}</strong></span>`;
  types.forEach(t => {
    const count = accounts.filter(a => a.type_id === t.id).length;
    const typeColors = { Asset:'#dbeafe;color:#1e40af', Liability:'#fee2e2;color:#991b1b', Equity:'#ede9fe;color:#5b21b6', Income:'#d1fae5;color:#065f46', Expense:'#ffedd5;color:#9a3412' };
    const tc = typeColors[t.name] || '#f1f5f9;color:#64748b';
    html += `<span class="filter-pill" onclick="document.getElementById('coa-type').value='${t.id}';renderCOATable()"
      style="background:${tc.split(';')[0].split('background:').pop()};color:${tc.split('color:').pop()};border:none">
      ${t.name} <strong>${count}</strong></span>`;
  });
  const el = document.getElementById('coa-type-pills');
  if (el) el.innerHTML = html;
}

function clearCOAFilters() {
  ['coa-search','coa-type','coa-nature','coa-leaf','coa-active'].forEach(id => { const e = document.getElementById(id); if(e) e.value = ''; });
  renderCOATable();
}

function calcAccountBalance(accountId) {
  const lines = DB.get('journal_lines').filter(l => l.account_id == accountId);
  const dr = lines.reduce((s,l) => s + parseFloat(l.debit||0), 0);
  const cr = lines.reduce((s,l) => s + parseFloat(l.credit||0), 0);
  const account = DB.get('accounts').find(a => a.id == accountId);
  const type    = DB.get('account_types').find(t => t.id == account?.type_id);
  const balance = type?.normal_balance === 'debit' ? dr - cr : cr - dr;
  return { dr, cr, balance };
}

function renderCOATable() {
  let accounts = DB.get('accounts');
  const q      = document.getElementById('coa-search')?.value?.toLowerCase() || '';
  const type   = document.getElementById('coa-type')?.value || '';
  const nature = document.getElementById('coa-nature')?.value || '';
  const leaf   = document.getElementById('coa-leaf')?.value ?? '';
  const active = document.getElementById('coa-active')?.value ?? '';

  const isFiltering = q || type || nature || leaf !== '' || active !== '';

  if (q)      accounts = accounts.filter(a => a.name.toLowerCase().includes(q) || a.code.toLowerCase().includes(q));
  if (type)   accounts = accounts.filter(a => a.type_id == type);
  if (nature) accounts = accounts.filter(a => DB.get('account_types').find(t=>t.id==a.type_id)?.nature === nature);
  if (leaf !== '') accounts = accounts.filter(a => String(a.is_leaf ? 1 : 0) === leaf);
  if (active !== '') accounts = accounts.filter(a => String(a.is_active ? 1 : 0) === active);

  const el = document.getElementById('coa-count');
  if (el) el.textContent = `(${accounts.length} accounts)`;

  const typeColors = { 1:'#dbeafe;color:#1e40af', 2:'#fee2e2;color:#991b1b', 3:'#ede9fe;color:#5b21b6', 4:'#d1fae5;color:#065f46', 5:'#ffedd5;color:#9a3412' };

  // Build tree rows (or flat when filtering)
  function buildRows(parentId, depth) {
    const children = accounts.filter(a => a.parent_id == parentId).sort((a,b) => a.code.localeCompare(b.code));
    let html = '';
    children.forEach(a => {
      const tc = typeColors[a.type_id] || '#f1f5f9;color:#64748b';
      const bg = tc.split(';')[0].split('background:').pop();
      const fg = tc.split('color:').pop();
      const bal = a.is_leaf ? calcAccountBalance(a.id) : null;
      const indent = isFiltering ? 0 : (coaExpanded ? depth : a.depth);
      html += `<tr style="${!a.is_active?'opacity:.55':''}">
        <td>
          <div style="padding-left:${indent*20}px;display:flex;align-items:center;gap:6px">
            <i class="bi bi-${a.is_leaf?'circle-fill':'folder2'}" style="font-size:${a.is_leaf?'8':'13'}px;color:${a.is_leaf?'var(--primary)':'var(--text-muted)'}"></i>
            <span style="font-weight:${a.depth<=1?'700':'500'};font-size:13px">${a.name}</span>
          </div>
        </td>
        <td><span class="mono" style="font-size:12px;font-weight:700;color:var(--primary)">${a.code}</span></td>
        <td><span class="badge-custom" style="background:${bg};color:${fg};font-size:10px">${getTypeName(a.type_id)}</span></td>
        <td style="font-size:12px;color:var(--text-muted)">${DB.get('account_types').find(t=>t.id==a.type_id)?.normal_balance||'—'}</td>
        <td style="font-size:12px;color:var(--text-muted)">${a.parent_id ? DB.get('accounts').find(x=>x.id==a.parent_id)?.code||'—' : '<span style="color:#94a3b8">Root</span>'}</td>
        <td style="text-align:center">${a.is_leaf ? '<i class="bi bi-check2-circle" style="color:var(--success);font-size:15px"></i>' : '<i class="bi bi-dash-circle" style="color:#cbd5e1;font-size:15px"></i>'}</td>
        <td style="font-weight:700;color:${bal?.balance >= 0 ? 'var(--text-main)' : 'var(--danger)'}">
          ${a.is_leaf ? fmtMoney(Math.abs(bal?.balance||0)) : '<span style="color:#cbd5e1;font-size:12px">—</span>'}
        </td>
        <td><span class="badge-custom ${a.is_active?'admitted':'inactive'}">${a.is_active?'Active':'Inactive'}</span></td>
        <td>
          <div class="d-flex gap-1">
            <button class="btn-icon edit"   onclick="openAccountForm(${a.id})"      title="Edit"><i class="bi bi-pencil"></i></button>
            <button class="btn-icon"        onclick="openAccountForm(null,${a.id})" title="Add Child"
              style="background:#d1fae5;color:#059669"><i class="bi bi-plus-lg"></i></button>
            <button class="btn-icon delete" onclick="deleteAccount(${a.id})"        title="Delete"><i class="bi bi-trash3"></i></button>
          </div>
        </td>
      </tr>`;
      if (!isFiltering && coaExpanded) html += buildRows(a.id, depth + 1);
      else if (!isFiltering && a.depth === 0) html += buildRows(a.id, depth + 1);
    });
    return html;
  }

  const tbody = document.getElementById('coa-table-body');
  if (!tbody) return;
  const rows = isFiltering
    ? accounts.sort((a,b) => a.code.localeCompare(b.code)).map(a => {
        const tc = typeColors[a.type_id] || '#f1f5f9;color:#64748b';
        const bg = tc.split(';')[0].split('background:').pop();
        const fg = tc.split('color:').pop();
        const bal = a.is_leaf ? calcAccountBalance(a.id) : null;
        return `<tr>
          <td><span style="font-weight:${a.depth<=1?'700':'500'};font-size:13px">${a.name}</span></td>
          <td><span class="mono" style="font-size:12px;font-weight:700;color:var(--primary)">${a.code}</span></td>
          <td><span class="badge-custom" style="background:${bg};color:${fg};font-size:10px">${getTypeName(a.type_id)}</span></td>
          <td style="font-size:12px;color:var(--text-muted)">${DB.get('account_types').find(t=>t.id==a.type_id)?.normal_balance||'—'}</td>
          <td style="font-size:12px;color:var(--text-muted)">${a.parent_id?DB.get('accounts').find(x=>x.id==a.parent_id)?.code||'—':'Root'}</td>
          <td style="text-align:center">${a.is_leaf?'<i class="bi bi-check2-circle" style="color:var(--success)"></i>':'—'}</td>
          <td style="font-weight:700">${a.is_leaf?fmtMoney(Math.abs(bal?.balance||0)):'—'}</td>
          <td><span class="badge-custom ${a.is_active?'admitted':'inactive'}">${a.is_active?'Active':'Inactive'}</span></td>
          <td>
            <div class="d-flex gap-1">
              <button class="btn-icon edit"   onclick="openAccountForm(${a.id})"><i class="bi bi-pencil"></i></button>
              <button class="btn-icon delete" onclick="deleteAccount(${a.id})"><i class="bi bi-trash3"></i></button>
            </div>
          </td>
        </tr>`;
      }).join('')
    : buildRows(null, 0);

  tbody.innerHTML = rows || `<tr><td colspan="9"><div class="empty-state"><i class="bi bi-diagram-3"></i><p>No accounts match filter</p></div></td></tr>`;
}

window.openAccountForm = function(id, parentId) {
  const accounts = DB.get('accounts');
  const a = id ? accounts.find(x => x.id === id) : null;
  const types = DB.get('account_types');
  const body = `
    <div class="row g-3">
      <div class="col-md-4">
        <label class="form-label-custom">Account Code *</label>
        <input type="text" class="form-control-custom" id="acf-code" value="${a?.code||''}" placeholder="e.g. 5201">
      </div>
      <div class="col-md-8">
        <label class="form-label-custom">Account Name *</label>
        <input type="text" class="form-control-custom" id="acf-name" value="${a?.name||''}" placeholder="e.g. Electricity Expense">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Account Type *</label>
        <select class="form-select-custom" id="acf-type">
          <option value="">Select type…</option>
          ${types.map(t => `<option value="${t.id}" ${t.id==a?.type_id?'selected':''}>${t.name} (${t.nature.replace('_',' ')})</option>`).join('')}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Parent Account</label>
        <select class="form-select-custom" id="acf-parent">
          <option value="">None (Root Account)</option>
          ${accounts.filter(x => x.id !== id).map(x =>
            `<option value="${x.id}" ${x.id==(a?.parent_id||parentId)?'selected':''}>${'— '.repeat(x.depth)}[${x.code}] ${x.name}</option>`
          ).join('')}
        </select>
      </div>
      <div class="col-md-4">
        <label class="form-label-custom">Postable (Leaf)?</label>
        <select class="form-select-custom" id="acf-leaf">
          <option value="1" ${a?.is_leaf!==false?'selected':''}>Yes — can post transactions</option>
          <option value="0" ${a?.is_leaf===false?'selected':''}>No — group/header only</option>
        </select>
      </div>
      <div class="col-md-4">
        <label class="form-label-custom">Status</label>
        <select class="form-select-custom" id="acf-active">
          <option value="1" ${a?.is_active!==false?'selected':''}>Active</option>
          <option value="0" ${a?.is_active===false?'selected':''}>Inactive</option>
        </select>
      </div>
      <div class="col-12">
        <label class="form-label-custom">Description</label>
        <textarea class="form-control-custom" id="acf-desc" rows="2" placeholder="Optional description">${a?.description||''}</textarea>
      </div>
    </div>`;
  openModal(a ? `Edit Account — ${a.code}` : 'Add Account', body, () => {
    const code   = document.getElementById('acf-code').value.trim();
    const name   = document.getElementById('acf-name').value.trim();
    const typeId = document.getElementById('acf-type').value;
    if (!code || !name) { showToast('Code and name required', 'danger'); return false; }
    if (!typeId)        { showToast('Account type required', 'danger'); return false; }

    const parentIdVal = document.getElementById('acf-parent').value ? parseInt(document.getElementById('acf-parent').value) : null;
    const parent      = parentIdVal ? accounts.find(x => x.id === parentIdVal) : null;
    const depth       = parent ? parent.depth + 1 : 0;

    const record = {
      id:          a?.id || (Math.max(0, ...accounts.map(x => x.id)) + 1),
      parent_id:   parentIdVal,
      type_id:     parseInt(typeId),
      code, name,
      depth,
      is_leaf:     document.getElementById('acf-leaf').value === '1',
      is_active:   document.getElementById('acf-active').value === '1',
      description: document.getElementById('acf-desc').value.trim(),
      created_at:  a?.created_at || new Date().toISOString(),
    };
    if (a) { const idx = accounts.findIndex(x => x.id === id); accounts[idx] = record; }
    else accounts.push(record);
    DB.set('accounts', accounts);
    showToast(a ? 'Account updated' : 'Account added', 'success');
    renderCOATable(); renderCOATypePills();
    return true;
  });
};

window.deleteAccount = function(id) {
  const a  = DB.get('accounts').find(x => x.id === id);
  const children = DB.get('accounts').filter(x => x.parent_id === id);
  if (children.length) { showToast('Cannot delete — has child accounts', 'danger'); return; }
  confirmDelete(`Delete account [${a?.code}] ${a?.name}?`, () => {
    DB.set('accounts', DB.get('accounts').filter(x => x.id !== id));
    showToast('Account deleted', 'danger');
    renderCOATable(); renderCOATypePills();
  });
};

window.exportCOACSV = function() {
  const data = DB.get('accounts');
  const headers = ['ID','Code','Name','Type','Nature','Normal Balance','Parent Code','Depth','Is Leaf','Is Active'];
  const rows = data.map(a => {
    const t = DB.get('account_types').find(x => x.id === a.type_id);
    const p = DB.get('accounts').find(x => x.id === a.parent_id);
    return [a.id,a.code,a.name,t?.name,t?.nature,t?.normal_balance,p?.code||'',a.depth,a.is_leaf?1:0,a.is_active?1:0].map(v=>`"${v??''}"`).join(',');
  });
  const csv = [headers.join(','), ...rows].join('\n');
  const el = document.createElement('a'); el.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  el.download = `chart_of_accounts_${new Date().toISOString().slice(0,10)}.csv`; el.click();
  showToast('COA exported', 'success');
};


// ══════════════════════════════════════════════════════════════
//  2. EXPENSE CATEGORIES (Parent / Child Tree)
// ══════════════════════════════════════════════════════════════
window.init_expense_categories = function() {
  document.getElementById('expense-categories-root').innerHTML = `
    <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
      <div>
        <h5 style="font-weight:800;margin:0">Expense Categories</h5>
        <div style="font-size:12px;color:var(--text-muted)">Independent parent/child category tree linked to Chart of Accounts</div>
      </div>
      <button class="btn-primary-custom" onclick="openExpCatForm()"><i class="bi bi-plus-lg"></i> Add Category</button>
    </div>

    <div class="row g-3">
      <!-- Tree view -->
      <div class="col-lg-5">
        <div class="card h-100">
          <div class="card-header-custom">
            <i class="bi bi-diagram-2" style="color:var(--primary)"></i>
            <span class="card-title">Category Tree</span>
          </div>
          <div class="card-body-custom" id="exp-cat-tree" style="max-height:600px;overflow-y:auto"></div>
        </div>
      </div>
      <!-- Flat list with filters -->
      <div class="col-lg-7">
        <div class="card">
          <div class="card-header-custom">
            <i class="bi bi-list-ul" style="color:var(--accent)"></i>
            <span class="card-title">All Categories</span>
            <div class="ms-auto search-wrap" style="max-width:200px">
              <i class="bi bi-search"></i>
              <input type="text" class="form-control-custom" id="expcat-search" placeholder="Search…" oninput="renderExpCatList()" style="font-size:12px">
            </div>
          </div>
          <div style="overflow-x:auto">
            <table class="table-custom">
              <thead><tr><th>Name</th><th>Code</th><th>Depth</th><th>COA Account</th><th>Leaf?</th><th>Status</th><th></th></tr></thead>
              <tbody id="expcat-table-body"></tbody>
            </table>
          </div>
        </div>
      </div>
    </div>`;
  renderExpCatTree();
  renderExpCatList();
};

function renderExpCatTree(parentId = null, container = null, depth = 0) {
  if (depth === 0) {
    const el = document.getElementById('exp-cat-tree');
    if (!el) return;
    el.innerHTML = '';
    container = el;
  }
  const cats = DB.get('expense_categories').filter(c => c.parent_id == parentId);
  cats.forEach(c => {
    const div = document.createElement('div');
    div.style.cssText = `padding-left:${depth*18}px;margin:1px 0`;
    div.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:8px;background:var(--body-bg);cursor:pointer;transition:background .15s"
        onmouseover="this.style.background='#e8f0fe'" onmouseout="this.style.background='var(--body-bg)'">
        <i class="bi bi-${c.is_leaf?'dot':'folder2-open'}" style="color:${c.is_leaf?'var(--primary)':'var(--accent)'};font-size:${c.is_leaf?'20':'14'}px"></i>
        <div style="flex:1">
          <span style="font-size:13px;font-weight:${c.depth<=1?'700':'500'}">${c.name}</span>
          <span class="mono" style="font-size:11px;color:var(--text-muted);margin-left:6px">${c.code||''}</span>
          ${c.account_id ? `<span style="font-size:10px;color:var(--success);margin-left:4px">→ ${getAccountShortName(c.account_id)}</span>` : ''}
        </div>
        <div class="d-flex gap-1">
          <button class="btn-icon" style="background:#dbeafe;color:#1e40af;width:24px;height:24px;font-size:11px"
            onclick="event.stopPropagation();openExpCatForm(null,${c.id})" title="Add Child"><i class="bi bi-plus-lg"></i></button>
          <button class="btn-icon edit" style="width:24px;height:24px;font-size:11px"
            onclick="event.stopPropagation();openExpCatForm(${c.id})" title="Edit"><i class="bi bi-pencil"></i></button>
          <button class="btn-icon delete" style="width:24px;height:24px;font-size:11px"
            onclick="event.stopPropagation();deleteExpCat(${c.id})" title="Delete"><i class="bi bi-trash3"></i></button>
        </div>
      </div>`;
    container.appendChild(div);
    renderExpCatTree(c.id, div, depth + 1);
  });
  if (depth === 0 && !cats.length) {
    const el = document.getElementById('exp-cat-tree');
    if (el) el.innerHTML = `<div class="empty-state"><i class="bi bi-tags"></i><p>No categories yet</p></div>`;
  }
}

function renderExpCatList() {
  const q    = document.getElementById('expcat-search')?.value?.toLowerCase() || '';
  let cats   = DB.get('expense_categories');
  if (q) cats = cats.filter(c => c.name.toLowerCase().includes(q) || (c.code||'').toLowerCase().includes(q));
  cats = [...cats].sort((a,b) => a.code?.localeCompare(b.code||'') || 0);
  const tbody = document.getElementById('expcat-table-body');
  if (!tbody) return;
  tbody.innerHTML = cats.length ? cats.map(c => `<tr>
    <td style="padding-left:${c.depth*14+12}px">
      <i class="bi bi-${c.is_leaf?'dot':'folder2'}" style="color:${c.is_leaf?'var(--primary)':'var(--accent)'}"></i>
      <strong style="font-size:13px;margin-left:4px">${c.name}</strong>
    </td>
    <td><span class="mono" style="font-size:12px">${c.code||'—'}</span></td>
    <td style="font-size:12px;color:var(--text-muted)">${['Root','Group','Sub','Leaf'][c.depth]||c.depth}</td>
    <td style="font-size:12px;color:var(--success)">${c.account_id ? getAccountShortName(c.account_id) : '—'}</td>
    <td style="text-align:center">${c.is_leaf ? '<i class="bi bi-check2-circle" style="color:var(--success)"></i>' : '—'}</td>
    <td><span class="badge-custom ${c.is_active?'admitted':'inactive'}">${c.is_active?'Active':'Inactive'}</span></td>
    <td>
      <div class="d-flex gap-1">
        <button class="btn-icon edit" onclick="openExpCatForm(${c.id})"><i class="bi bi-pencil"></i></button>
        <button class="btn-icon delete" onclick="deleteExpCat(${c.id})"><i class="bi bi-trash3"></i></button>
      </div>
    </td>
  </tr>`).join('')
  : `<tr><td colspan="7"><div class="empty-state"><i class="bi bi-tags"></i><p>No categories</p></div></td></tr>`;
}

window.openExpCatForm = function(id, parentId) {
  const cats = DB.get('expense_categories');
  const c    = id ? cats.find(x => x.id === id) : null;
  const body = `
    <div class="row g-3">
      <div class="col-md-8">
        <label class="form-label-custom">Category Name *</label>
        <input type="text" class="form-control-custom" id="ecf-name" value="${c?.name||''}" placeholder="e.g. Electricity Bill">
      </div>
      <div class="col-md-4">
        <label class="form-label-custom">Code</label>
        <input type="text" class="form-control-custom" id="ecf-code" value="${c?.code||''}" placeholder="OPX-UTL-E">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Parent Category</label>
        <select class="form-select-custom" id="ecf-parent">
          <option value="">None (Root)</option>
          ${cats.filter(x => x.id !== id && !x.is_leaf).map(x =>
            `<option value="${x.id}" ${x.id==(c?.parent_id||parentId)?'selected':''}>${'— '.repeat(x.depth)}${x.name}</option>`
          ).join('')}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Link to COA Account (leaf only)</label>
        <select class="form-select-custom" id="ecf-account">
          <option value="">None</option>
          ${getLeafAccountOptions(c?.account_id, 5)}
        </select>
      </div>
      <div class="col-md-4">
        <label class="form-label-custom">Is Leaf (selectable)?</label>
        <select class="form-select-custom" id="ecf-leaf">
          <option value="1" ${c?.is_leaf?'selected':''}>Yes — selectable on voucher</option>
          <option value="0" ${!c?.is_leaf?'selected':''}>No — group only</option>
        </select>
      </div>
      <div class="col-md-4">
        <label class="form-label-custom">Status</label>
        <select class="form-select-custom" id="ecf-active">
          <option value="1" ${c?.is_active!==false?'selected':''}>Active</option>
          <option value="0" ${c?.is_active===false?'selected':''}>Inactive</option>
        </select>
      </div>
    </div>`;
  openModal(c ? 'Edit Category' : 'Add Expense Category', body, () => {
    const name = document.getElementById('ecf-name').value.trim();
    if (!name) { showToast('Name required', 'danger'); return false; }
    const pId   = document.getElementById('ecf-parent').value ? parseInt(document.getElementById('ecf-parent').value) : null;
    const parent = pId ? cats.find(x => x.id === pId) : null;
    const record = {
      id:        c?.id || (Math.max(0, ...cats.map(x => x.id)) + 1),
      parent_id: pId,
      account_id:document.getElementById('ecf-account').value ? parseInt(document.getElementById('ecf-account').value) : null,
      name,
      code:      document.getElementById('ecf-code').value.trim(),
      depth:     parent ? parent.depth + 1 : 0,
      is_leaf:   document.getElementById('ecf-leaf').value === '1',
      is_active: document.getElementById('ecf-active').value === '1',
    };
    if (c) { const idx = cats.findIndex(x => x.id === id); cats[idx] = record; }
    else cats.push(record);
    DB.set('expense_categories', cats);
    showToast(c ? 'Category updated' : 'Category added', 'success');
    renderExpCatTree(); renderExpCatList();
    return true;
  });
};

window.deleteExpCat = function(id) {
  const children = DB.get('expense_categories').filter(c => c.parent_id === id);
  if (children.length) { showToast('Cannot delete — has child categories', 'danger'); return; }
  const c = DB.get('expense_categories').find(x => x.id === id);
  confirmDelete(`Delete category "${c?.name}"?`, () => {
    DB.set('expense_categories', DB.get('expense_categories').filter(x => x.id !== id));
    showToast('Category deleted', 'danger');
    renderExpCatTree(); renderExpCatList();
  });
};


// ══════════════════════════════════════════════════════════════
//  3. EXPENSE VOUCHERS
// ══════════════════════════════════════════════════════════════
let evState = { search:'', status:'', category:'', fy:'', mode:'', dateFrom:'', dateTo:'', page:1, perPage:15 };

window.init_vouchers = function() {
  const currentFY = getCurrentFY();
  document.getElementById('vouchers-root').innerHTML = `
    <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
      <div>
        <h5 style="font-weight:800;margin:0">Expense Vouchers</h5>
        <div style="font-size:12px;color:var(--text-muted)">Record and track all institute expenses with approval workflow</div>
      </div>
      <div class="d-flex gap-2">
        <button class="btn-outline-custom" onclick="exportVouchersCSV()"><i class="bi bi-download"></i> Export</button>
        <button class="btn-primary-custom" onclick="openVoucherForm()"><i class="bi bi-plus-lg"></i> New Voucher</button>
      </div>
    </div>

    <!-- Summary -->
    <div class="row g-3 mb-3" id="ev-summary-row"></div>

    <!-- Filters -->
    <div class="card mb-3">
      <div class="card-body-custom">
        <div class="row g-2 align-items-end">
          <div class="col-sm-4 col-lg-3">
            <label class="form-label-custom">Search</label>
            <div class="search-wrap"><i class="bi bi-search"></i>
              <input type="text" class="form-control-custom" id="ev-search" placeholder="Voucher no, payee, desc…" oninput="evFilterChange()">
            </div>
          </div>
          <div class="col-sm-3 col-lg-2">
            <label class="form-label-custom">Status</label>
            <select class="form-select-custom" id="ev-status" onchange="evFilterChange()">
              <option value="">All</option>
              ${['draft','submitted','approved','rejected','paid'].map(s =>
                `<option value="${s}">${s.charAt(0).toUpperCase()+s.slice(1)}</option>`).join('')}
            </select>
          </div>
          <div class="col-sm-3 col-lg-2">
            <label class="form-label-custom">Category</label>
            <select class="form-select-custom" id="ev-category" onchange="evFilterChange()">
              <option value="">All Categories</option>
              ${DB.get('expense_categories').filter(c=>c.is_leaf).map(c=>`<option value="${c.id}">${c.name}</option>`).join('')}
            </select>
          </div>
          <div class="col-sm-3 col-lg-2">
            <label class="form-label-custom">Fiscal Year</label>
            <select class="form-select-custom" id="ev-fy" onchange="evFilterChange()">
              <option value="">All FYs</option>
              ${getFYOptions(currentFY?.id)}
            </select>
          </div>
          <div class="col-sm-3 col-lg-2">
            <label class="form-label-custom">Pay Mode</label>
            <select class="form-select-custom" id="ev-mode" onchange="evFilterChange()">
              <option value="">All</option>
              ${['cash','bank','cheque','online'].map(m=>`<option value="${m}">${m}</option>`).join('')}
            </select>
          </div>
          <div class="col-sm-3 col-lg-2">
            <label class="form-label-custom">From</label>
            <input type="date" class="form-control-custom" id="ev-from" onchange="evFilterChange()">
          </div>
          <div class="col-sm-3 col-lg-2">
            <label class="form-label-custom">To</label>
            <input type="date" class="form-control-custom" id="ev-to" onchange="evFilterChange()">
          </div>
          <div class="col-auto">
            <button class="btn-outline-custom" onclick="clearEvFilters()"><i class="bi bi-x-circle"></i> Clear</button>
          </div>
        </div>
        <div class="d-flex gap-2 flex-wrap mt-3" id="ev-status-pills"></div>
      </div>
    </div>

    <div class="card">
      <div class="card-header-custom">
        <i class="bi bi-journal-text" style="color:var(--primary);font-size:17px"></i>
        <span class="card-title">Expense Register</span>
        <span id="ev-count" style="font-size:12px;color:var(--text-muted);margin-left:4px"></span>
        <span id="ev-total-label" style="font-size:12px;font-weight:700;color:var(--danger);margin-left:auto"></span>
      </div>
      <div style="overflow-x:auto">
        <table class="table-custom">
          <thead>
            <tr><th>Voucher No</th><th>Date</th><th>Category</th><th>Payee</th><th>Description</th><th>Mode</th><th>Amount</th><th>FY</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody id="ev-table-body"></tbody>
        </table>
      </div>
      <div class="card-body-custom" id="ev-pagination" style="padding-top:12px;border-top:1px solid var(--border)"></div>
    </div>`;

  renderVoucherSummary();
  renderVoucherStatusPills();
  renderVouchersTable();
};

function getEvFilteredData() {
  let data = DB.get('expense_vouchers');
  const q = (evState.search||'').toLowerCase();
  if (q) data = data.filter(v => (v.voucher_no||'').toLowerCase().includes(q) || (v.payee||'').toLowerCase().includes(q) || (v.description||'').toLowerCase().includes(q));
  if (evState.status)   data = data.filter(v => v.status === evState.status);
  if (evState.category) data = data.filter(v => v.category_id == evState.category);
  if (evState.fy)       data = data.filter(v => v.fiscal_year_id == evState.fy);
  if (evState.mode)     data = data.filter(v => v.payment_mode === evState.mode);
  if (evState.dateFrom) data = data.filter(v => v.voucher_date >= evState.dateFrom);
  if (evState.dateTo)   data = data.filter(v => v.voucher_date <= evState.dateTo);
  return [...data].sort((a,b) => b.id - a.id);
}

function evFilterChange() {
  evState.search   = document.getElementById('ev-search')?.value||'';
  evState.status   = document.getElementById('ev-status')?.value||'';
  evState.category = document.getElementById('ev-category')?.value||'';
  evState.fy       = document.getElementById('ev-fy')?.value||'';
  evState.mode     = document.getElementById('ev-mode')?.value||'';
  evState.dateFrom = document.getElementById('ev-from')?.value||'';
  evState.dateTo   = document.getElementById('ev-to')?.value||'';
  evState.page     = 1;
  renderVoucherStatusPills();
  renderVouchersTable();
}
function clearEvFilters() {
  evState = { search:'', status:'', category:'', fy:'', mode:'', dateFrom:'', dateTo:'', page:1, perPage:15 };
  ['ev-search','ev-status','ev-category','ev-fy','ev-mode','ev-from','ev-to'].forEach(id => { const e = document.getElementById(id); if(e) e.value=''; });
  renderVoucherStatusPills(); renderVouchersTable();
}

function renderVoucherSummary() {
  const v   = DB.get('expense_vouchers');
  const total = v.reduce((s,x)=>s+parseFloat(x.amount||0),0);
  const paid  = v.filter(x=>x.status==='paid').reduce((s,x)=>s+parseFloat(x.amount||0),0);
  const pend  = v.filter(x=>['draft','submitted'].includes(x.status)).length;
  const appv  = v.filter(x=>x.status==='approved').reduce((s,x)=>s+parseFloat(x.amount||0),0);
  document.getElementById('ev-summary-row').innerHTML = `
    <div class="col-6 col-md-3"><div class="stat-card">
      <div class="stat-icon orange"><i class="bi bi-journal-text"></i></div>
      <div><div class="stat-value">${v.length}</div><div class="stat-label">Total Vouchers</div></div>
    </div></div>
    <div class="col-6 col-md-3"><div class="stat-card">
      <div class="stat-icon red"><i class="bi bi-cash"></i></div>
      <div><div class="stat-value">${fmtMoney(paid)}</div><div class="stat-label">Paid Expenses</div></div>
    </div></div>
    <div class="col-6 col-md-3"><div class="stat-card">
      <div class="stat-icon amber"><i class="bi bi-hourglass"></i></div>
      <div><div class="stat-value">${pend}</div><div class="stat-label">Pending Approval</div></div>
    </div></div>
    <div class="col-6 col-md-3"><div class="stat-card">
      <div class="stat-icon purple"><i class="bi bi-check2-circle"></i></div>
      <div><div class="stat-value">${fmtMoney(appv)}</div><div class="stat-label">Approved (Unpaid)</div></div>
    </div></div>`;
}

function renderVoucherStatusPills() {
  const all = DB.get('expense_vouchers');
  const statuses = ['draft','submitted','approved','rejected','paid'];
  let html = `<span class="filter-pill ${evState.status===''?'active':''}" onclick="setEvStatusFilter('')">All <strong>${all.length}</strong></span>`;
  statuses.forEach(s => {
    const cnt = all.filter(v=>v.status===s).length;
    if (!cnt) return;
    html += `<span class="filter-pill ${evState.status===s?'active':''}" onclick="setEvStatusFilter('${s}')">${s.charAt(0).toUpperCase()+s.slice(1)} <strong>${cnt}</strong></span>`;
  });
  const el = document.getElementById('ev-status-pills'); if (el) el.innerHTML = html;
}
window.setEvStatusFilter = function(s) {
  evState.status = s; evState.page = 1;
  const sel = document.getElementById('ev-status'); if (sel) sel.value = s;
  renderVoucherStatusPills(); renderVouchersTable();
};

function renderVouchersTable() {
  const data  = getEvFilteredData();
  const total = data.length;
  const totalAmt = data.reduce((s,v)=>s+parseFloat(v.amount||0),0);
  const el = document.getElementById('ev-count'); if (el) el.textContent=`(${total})`;
  const tl = document.getElementById('ev-total-label'); if (tl) tl.textContent=fmtMoney(totalAmt);

  const { page, perPage } = evState;
  const sliced = data.slice((page-1)*perPage, page*perPage);
  const statusColors = { draft:'inactive', submitted:'review', approved:'admitted', rejected:'rejected', paid:'paid' };
  const modeColors   = { cash:'#d1fae5;color:#065f46', bank:'#dbeafe;color:#1e40af', cheque:'#fef3c7;color:#92400e', online:'#ede9fe;color:#5b21b6' };

  const tbody = document.getElementById('ev-table-body');
  if (!tbody) return;
  tbody.innerHTML = sliced.length ? sliced.map(v => {
    const mc = modeColors[v.payment_mode] || '#f1f5f9;color:#64748b';
    return `<tr>
      <td><span class="mono" style="font-size:12px;font-weight:700;color:var(--primary)">${v.voucher_no}</span></td>
      <td style="font-size:12px;white-space:nowrap">${fmtDate(v.voucher_date)}</td>
      <td><span style="font-size:12px">${getCatName(v.category_id)}</span></td>
      <td style="font-size:13px;font-weight:500">${v.payee||'—'}</td>
      <td style="max-width:180px;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${v.description||''}">${v.description||'—'}</td>
      <td><span class="badge-custom" style="background:${mc.split(';')[0].split('background:').pop()};color:${mc.split('color:').pop()};font-size:10px">${v.payment_mode||'—'}</span></td>
      <td style="font-weight:800;color:var(--danger)">${fmtMoney(v.amount)}</td>
      <td style="font-size:11px;color:var(--text-muted)">${getFYName(v.fiscal_year_id)}</td>
      <td><span class="badge-custom ${statusColors[v.status]||'pending'}">${v.status}</span></td>
      <td>
        <div class="d-flex gap-1">
          <button class="btn-icon view"   onclick="viewVoucher(${v.id})" title="View"><i class="bi bi-eye"></i></button>
          <button class="btn-icon edit"   onclick="openVoucherForm(${v.id})" title="Edit" ${['approved','paid'].includes(v.status)?'disabled':''}><i class="bi bi-pencil"></i></button>
          <button class="btn-icon"        onclick="approveVoucher(${v.id})" title="Approve"
            style="background:#d1fae5;color:#059669" ${v.status!=='submitted'?'disabled':''}><i class="bi bi-check2"></i></button>
          <button class="btn-icon"        onclick="markVoucherPaid(${v.id})" title="Mark Paid"
            style="background:#dbeafe;color:#1e40af" ${v.status!=='approved'?'disabled':''}><i class="bi bi-cash"></i></button>
          <button class="btn-icon delete" onclick="deleteVoucher(${v.id})" title="Delete" ${v.status==='paid'?'disabled':''}><i class="bi bi-trash3"></i></button>
        </div>
      </td>
    </tr>`;
  }).join('')
  : `<tr><td colspan="10"><div class="empty-state"><i class="bi bi-journal-text"></i><p>No expense vouchers found</p></div></td></tr>`;

  const pag = document.getElementById('ev-pagination'); if (pag) pag.innerHTML = buildPagination(total, page, perPage, 'goEvPage');
}
window.goEvPage = function(p) { evState.page = p; renderVouchersTable(); };

window.openVoucherForm = function(id) {
  const vouchers = DB.get('expense_vouchers');
  const v = id ? vouchers.find(x => x.id === id) : null;
  const currentFY = getCurrentFY();
  const body = `
    <div class="row g-3">
      <div class="col-md-6">
        <label class="form-label-custom">Voucher Date *</label>
        <input type="date" class="form-control-custom" id="vf-date" value="${v?.voucher_date||new Date().toISOString().slice(0,10)}">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Fiscal Year *</label>
        <select class="form-select-custom" id="vf-fy">
          ${getFYOptions(v?.fiscal_year_id||currentFY?.id)}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Expense Category *</label>
        <select class="form-select-custom" id="vf-cat">
          <option value="">Select leaf category…</option>
          ${getCategoryTree()}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Payee Name</label>
        <input type="text" class="form-control-custom" id="vf-payee" value="${v?.payee||''}" placeholder="Supplier / employee name">
      </div>
      <div class="col-12">
        <label class="form-label-custom">Description *</label>
        <textarea class="form-control-custom" id="vf-desc" rows="2" placeholder="What was this expense for?">${v?.description||''}</textarea>
      </div>
      <div class="col-md-4">
        <label class="form-label-custom">Amount (₨) *</label>
        <input type="number" class="form-control-custom" id="vf-amount" value="${v?.amount||''}" placeholder="0" min="0">
      </div>
      <div class="col-md-4">
        <label class="form-label-custom">Payment Mode</label>
        <select class="form-select-custom" id="vf-mode">
          ${['cash','bank','cheque','online'].map(m => `<option value="${m}" ${m===(v?.payment_mode||'cash')?'selected':''}>${m}</option>`).join('')}
        </select>
      </div>
      <div class="col-md-4">
        <label class="form-label-custom">Status</label>
        <select class="form-select-custom" id="vf-status">
          ${['draft','submitted','approved','rejected','paid'].map(s =>
            `<option value="${s}" ${s===(v?.status||'draft')?'selected':''}>${s.charAt(0).toUpperCase()+s.slice(1)}</option>`).join('')}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Attachment (file path/ref)</label>
        <input type="text" class="form-control-custom" id="vf-attach" value="${v?.attachment_path||''}" placeholder="Invoice ref or scan path">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Auto-post Journal Entry?</label>
        <select class="form-select-custom" id="vf-journal">
          <option value="1">Yes — create double-entry JV</option>
          <option value="0">No</option>
        </select>
      </div>
    </div>`;

  openModal(v ? `Edit Voucher ${v.voucher_no}` : 'New Expense Voucher', body, () => {
    const date   = document.getElementById('vf-date').value;
    const fyId   = document.getElementById('vf-fy').value;
    const catId  = document.getElementById('vf-cat').value;
    const desc   = document.getElementById('vf-desc').value.trim();
    const amount = document.getElementById('vf-amount').value;
    if (!date)   { showToast('Date required', 'danger'); return false; }
    if (!catId)  { showToast('Category required', 'danger'); return false; }
    if (!desc)   { showToast('Description required', 'danger'); return false; }
    if (!amount) { showToast('Amount required', 'danger'); return false; }

    const status = document.getElementById('vf-status').value;
    let entryId  = v?.entry_id || null;

    // Auto-post journal if requested and status is approved/paid
    if (document.getElementById('vf-journal').value === '1' && ['approved','paid'].includes(status)) {
      const cat     = DB.get('expense_categories').find(x => x.id == catId);
      const expAcct = cat?.account_id || 500;
      const cashAcct = 102; // Cash in Hand default
      const entries  = DB.get('journal_entries');
      const lines    = DB.get('journal_lines');
      const jvNo     = nextJVNo();
      const jvId     = DB.nextId('journal_entries');
      entries.push({ id:jvId, fiscal_year_id:parseInt(fyId), entry_no:jvNo, entry_date:date, type:'payment', reference:v?.voucher_no||'NEW', description:desc, is_posted:true, created_by:1, created_at:new Date().toISOString() });
      lines.push({ id:DB.nextId('journal_lines'),   entry_id:jvId, account_id:expAcct,  debit:parseFloat(amount), credit:0,     narration:desc });
      lines.push({ id:DB.nextId('journal_lines')+1, entry_id:jvId, account_id:cashAcct, debit:0, credit:parseFloat(amount),     narration:desc });
      DB.set('journal_entries', entries);
      DB.set('journal_lines',   lines);
      entryId = jvId;
    }

    const record = {
      id:              v?.id || DB.nextId('expense_vouchers'),
      entry_id:        entryId,
      category_id:     parseInt(catId),
      fiscal_year_id:  parseInt(fyId),
      voucher_no:      v?.voucher_no || nextVoucherNo(),
      voucher_date:    date,
      payee:           document.getElementById('vf-payee').value.trim(),
      description:     desc,
      amount:          parseFloat(amount),
      payment_mode:    document.getElementById('vf-mode').value,
      attachment_path: document.getElementById('vf-attach').value.trim(),
      approved_by:     null,
      status,
      created_by: 1,
      created_at: v?.created_at || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    if (v) { const idx = vouchers.findIndex(x => x.id === id); vouchers[idx] = record; }
    else   vouchers.push(record);
    DB.set('expense_vouchers', vouchers);
    showToast(v ? 'Voucher updated' : `Voucher ${record.voucher_no} created`, 'success');
    logActivity(`Expense: ${desc} — ${fmtMoney(amount)}`, 'journal-text', '#ffedd5', '#9a3412');
    renderVouchersTable(); renderVoucherSummary(); renderVoucherStatusPills();
    return true;
  });

  // Pre-select category
  setTimeout(() => { if (v?.category_id) { const sel = document.getElementById('vf-cat'); if (sel) sel.value = v.category_id; } }, 100);
};

window.approveVoucher = function(id) {
  const v = DB.get('expense_vouchers').find(x => x.id === id);
  if (!v || v.status !== 'submitted') return;
  const vouchers = DB.get('expense_vouchers');
  const idx = vouchers.findIndex(x => x.id === id);
  vouchers[idx].status = 'approved'; vouchers[idx].approved_by = 1; vouchers[idx].updated_at = new Date().toISOString();
  DB.set('expense_vouchers', vouchers);
  showToast(`Voucher ${v.voucher_no} approved`, 'success');
  renderVouchersTable(); renderVoucherSummary(); renderVoucherStatusPills();
};

window.markVoucherPaid = function(id) {
  const vouchers = DB.get('expense_vouchers');
  const idx = vouchers.findIndex(x => x.id === id);
  if (idx === -1 || vouchers[idx].status !== 'approved') return;
  vouchers[idx].status = 'paid'; vouchers[idx].updated_at = new Date().toISOString();
  DB.set('expense_vouchers', vouchers);
  showToast('Voucher marked as paid', 'success');
  renderVouchersTable(); renderVoucherSummary(); renderVoucherStatusPills();
};

window.viewVoucher = function(id) {
  const v = DB.get('expense_vouchers').find(x => x.id === id);
  if (!v) return;
  const statusColors = { draft:'inactive', submitted:'review', approved:'admitted', rejected:'rejected', paid:'paid' };
  const body = `
    <div class="row g-3">
      <div class="col-md-6">
        <div style="background:var(--body-bg);border-radius:10px;padding:14px">
          ${infoRow('Voucher No', `<span class="mono" style="font-weight:800;color:var(--primary)">${v.voucher_no}</span>`)}
          ${infoRow('Date', fmtDate(v.voucher_date))}
          ${infoRow('Fiscal Year', getFYName(v.fiscal_year_id))}
          ${infoRow('Category', getCatName(v.category_id))}
          ${infoRow('Payee', v.payee)}
          ${infoRow('Description', v.description)}
          ${infoRow('Status', `<span class="badge-custom ${statusColors[v.status]||'pending'}">${v.status}</span>`)}
        </div>
      </div>
      <div class="col-md-6">
        <div style="background:var(--body-bg);border-radius:10px;padding:14px">
          ${infoRow('Amount', `<strong style="font-size:22px;color:var(--danger)">${fmtMoney(v.amount)}</strong>`)}
          ${infoRow('Payment Mode', v.payment_mode)}
          ${infoRow('Attachment', v.attachment_path)}
          ${infoRow('Journal Entry', v.entry_id ? `JV #${v.entry_id}` : 'Not posted')}
          ${infoRow('Created', fmtDateTime(v.created_at))}
          ${infoRow('Updated', fmtDateTime(v.updated_at))}
        </div>
      </div>
    </div>`;

  document.getElementById('sharedModalTitle').textContent = `Voucher — ${v.voucher_no}`;
  document.getElementById('sharedModalBody').innerHTML = body;
  document.getElementById('sharedModalFooter').innerHTML = `
    <button class="btn-outline-custom" data-bs-dismiss="modal">Close</button>
    ${v.status === 'submitted' ? `<button class="btn-primary-custom" style="background:var(--success)" onclick="approveVoucher(${id});bootstrap.Modal.getInstance(document.getElementById('sharedModal')).hide()"><i class="bi bi-check2"></i> Approve</button>` : ''}
    ${v.status === 'approved'  ? `<button class="btn-primary-custom" onclick="markVoucherPaid(${id});bootstrap.Modal.getInstance(document.getElementById('sharedModal')).hide()"><i class="bi bi-cash"></i> Mark Paid</button>` : ''}`;
  new bootstrap.Modal(document.getElementById('sharedModal')).show();
};

window.deleteVoucher = function(id) {
  const v = DB.get('expense_vouchers').find(x => x.id === id);
  if (v?.status === 'paid') { showToast('Cannot delete a paid voucher', 'danger'); return; }
  confirmDelete(`Delete voucher ${v?.voucher_no}?`, () => {
    DB.set('expense_vouchers', DB.get('expense_vouchers').filter(x => x.id !== id));
    showToast('Voucher deleted', 'danger');
    renderVouchersTable(); renderVoucherSummary(); renderVoucherStatusPills();
  });
};

window.exportVouchersCSV = function() {
  const data = getEvFilteredData();
  if (!data.length) { showToast('No data', 'warning'); return; }
  const headers = ['Voucher No','Date','Category','Payee','Description','Mode','Amount','FY','Status'];
  const rows = data.map(v => [v.voucher_no,v.voucher_date,getCatName(v.category_id),v.payee,v.description,v.payment_mode,v.amount,getFYName(v.fiscal_year_id),v.status].map(x=>`"${x??''}"`).join(','));
  const csv  = [headers.join(','), ...rows].join('\n');
  const el   = document.createElement('a'); el.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  el.download = `vouchers_${new Date().toISOString().slice(0,10)}.csv`; el.click();
  showToast('Vouchers exported', 'success');
};


// ══════════════════════════════════════════════════════════════
//  4. INCOME RECORDS
// ══════════════════════════════════════════════════════════════
let irState = { search:'', source:'', fy:'', dateFrom:'', dateTo:'', page:1, perPage:15 };

window.init_income = function() {
  const currentFY = getCurrentFY();
  document.getElementById('income-root').innerHTML = `
    <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
      <div>
        <h5 style="font-weight:800;margin:0">Income Records</h5>
        <div style="font-size:12px;color:var(--text-muted)">Non-fee income — donations, grants, misc receipts</div>
      </div>
      <div class="d-flex gap-2">
        <button class="btn-outline-custom" onclick="exportIncomeCSV()"><i class="bi bi-download"></i> Export</button>
        <button class="btn-primary-custom" onclick="openIncomeForm()"><i class="bi bi-plus-lg"></i> Add Income</button>
      </div>
    </div>

    <!-- Summary -->
    <div class="row g-3 mb-3" id="ir-summary-row"></div>

    <!-- Filters -->
    <div class="card mb-3">
      <div class="card-body-custom">
        <div class="row g-2 align-items-end">
          <div class="col-sm-4 col-lg-3">
            <label class="form-label-custom">Search</label>
            <div class="search-wrap"><i class="bi bi-search"></i>
              <input type="text" class="form-control-custom" id="ir-search" placeholder="Source, description, ref…" oninput="irFilterChange()">
            </div>
          </div>
          <div class="col-sm-3 col-lg-2">
            <label class="form-label-custom">Source</label>
            <select class="form-select-custom" id="ir-source" onchange="irFilterChange()">
              <option value="">All Sources</option>
              ${['fee','donation','grant','misc'].map(s=>`<option value="${s}">${s.charAt(0).toUpperCase()+s.slice(1)}</option>`).join('')}
            </select>
          </div>
          <div class="col-sm-3 col-lg-2">
            <label class="form-label-custom">Account</label>
            <select class="form-select-custom" id="ir-account" onchange="irFilterChange()">
              <option value="">All Accounts</option>
              ${getLeafAccountOptions(null, 4)}
            </select>
          </div>
          <div class="col-sm-3 col-lg-2">
            <label class="form-label-custom">Fiscal Year</label>
            <select class="form-select-custom" id="ir-fy" onchange="irFilterChange()">
              <option value="">All FYs</option>
              ${getFYOptions(currentFY?.id)}
            </select>
          </div>
          <div class="col-sm-3 col-lg-2">
            <label class="form-label-custom">From</label>
            <input type="date" class="form-control-custom" id="ir-from" onchange="irFilterChange()">
          </div>
          <div class="col-sm-3 col-lg-2">
            <label class="form-label-custom">To</label>
            <input type="date" class="form-control-custom" id="ir-to" onchange="irFilterChange()">
          </div>
          <div class="col-auto">
            <button class="btn-outline-custom" onclick="clearIrFilters()"><i class="bi bi-x-circle"></i> Clear</button>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header-custom">
        <i class="bi bi-graph-up-arrow" style="color:var(--success);font-size:17px"></i>
        <span class="card-title">Income Register</span>
        <span id="ir-count" style="font-size:12px;color:var(--text-muted);margin-left:4px"></span>
        <span id="ir-total" style="font-size:12px;font-weight:700;color:var(--success);margin-left:auto"></span>
      </div>
      <div style="overflow-x:auto">
        <table class="table-custom">
          <thead>
            <tr><th>Record No</th><th>Date</th><th>Account</th><th>Source</th><th>Description</th><th>Reference</th><th>FY</th><th>Amount</th><th>Actions</th></tr>
          </thead>
          <tbody id="ir-table-body"></tbody>
        </table>
      </div>
      <div class="card-body-custom" id="ir-pagination" style="padding-top:12px;border-top:1px solid var(--border)"></div>
    </div>`;
  renderIncomeSummary();
  renderIncomeTable();
};

function getIrFilteredData() {
  let data = DB.get('income_records');
  const q = (irState.search||'').toLowerCase();
  if (q) data = data.filter(r => (r.source||'').toLowerCase().includes(q)||(r.description||'').toLowerCase().includes(q)||(r.reference||'').toLowerCase().includes(q));
  if (irState.source)  data = data.filter(r => r.source === irState.source);
  if (irState.account) data = data.filter(r => r.account_id == irState.account);
  if (irState.fy)      data = data.filter(r => r.fiscal_year_id == irState.fy);
  if (irState.dateFrom)data = data.filter(r => r.record_date >= irState.dateFrom);
  if (irState.dateTo)  data = data.filter(r => r.record_date <= irState.dateTo);
  return [...data].sort((a,b) => b.id - a.id);
}
function irFilterChange() {
  irState.search   = document.getElementById('ir-search')?.value||'';
  irState.source   = document.getElementById('ir-source')?.value||'';
  irState.account  = document.getElementById('ir-account')?.value||'';
  irState.fy       = document.getElementById('ir-fy')?.value||'';
  irState.dateFrom = document.getElementById('ir-from')?.value||'';
  irState.dateTo   = document.getElementById('ir-to')?.value||'';
  irState.page     = 1;
  renderIncomeTable();
}
function clearIrFilters() {
  irState = { search:'', source:'', account:'', fy:'', dateFrom:'', dateTo:'', page:1, perPage:15 };
  ['ir-search','ir-source','ir-account','ir-fy','ir-from','ir-to'].forEach(id => { const e=document.getElementById(id); if(e) e.value=''; });
  renderIncomeTable();
}

function renderIncomeSummary() {
  const data   = DB.get('income_records');
  const total  = data.reduce((s,r)=>s+parseFloat(r.amount||0),0);
  const month  = new Date().toISOString().slice(0,7);
  const mTotal = data.filter(r=>(r.record_date||'').startsWith(month)).reduce((s,r)=>s+parseFloat(r.amount||0),0);
  const bySource = {};
  data.forEach(r => { bySource[r.source] = (bySource[r.source]||0) + parseFloat(r.amount||0); });

  document.getElementById('ir-summary-row').innerHTML = `
    <div class="col-6 col-md-3"><div class="stat-card">
      <div class="stat-icon green"><i class="bi bi-graph-up-arrow"></i></div>
      <div><div class="stat-value">${fmtMoney(total)}</div><div class="stat-label">Total Income</div></div>
    </div></div>
    <div class="col-6 col-md-3"><div class="stat-card">
      <div class="stat-icon teal"><i class="bi bi-calendar3"></i></div>
      <div><div class="stat-value">${fmtMoney(mTotal)}</div><div class="stat-label">This Month</div></div>
    </div></div>
    <div class="col-6 col-md-3"><div class="stat-card">
      <div class="stat-icon blue"><i class="bi bi-hash"></i></div>
      <div><div class="stat-value">${data.length}</div><div class="stat-label">Total Entries</div></div>
    </div></div>
    <div class="col-6 col-md-3"><div class="stat-card">
      <div class="stat-icon purple"><i class="bi bi-tags"></i></div>
      <div><div class="stat-value">${Object.keys(bySource).length}</div><div class="stat-label">Income Sources</div></div>
    </div></div>`;
}

function renderIncomeTable() {
  const data  = getIrFilteredData();
  const total = data.length;
  const totalAmt = data.reduce((s,r)=>s+parseFloat(r.amount||0),0);
  const el = document.getElementById('ir-count'); if(el) el.textContent=`(${total})`;
  const tl = document.getElementById('ir-total'); if(tl) tl.textContent=fmtMoney(totalAmt);

  const { page, perPage } = irState;
  const sliced = data.slice((page-1)*perPage, page*perPage);
  const srcColors = { fee:'#d1fae5;color:#065f46', donation:'#ede9fe;color:#5b21b6', grant:'#dbeafe;color:#1e40af', misc:'#fef3c7;color:#92400e' };

  const tbody = document.getElementById('ir-table-body');
  if (!tbody) return;
  tbody.innerHTML = sliced.length ? sliced.map(r => {
    const sc = srcColors[r.source] || '#f1f5f9;color:#64748b';
    return `<tr>
      <td><span class="mono" style="font-size:12px;font-weight:700;color:var(--primary)">${r.record_no||`IR-${r.id}`}</span></td>
      <td style="font-size:12px;white-space:nowrap">${fmtDate(r.record_date)}</td>
      <td style="font-size:12px">${getAccountShortName(r.account_id)}</td>
      <td><span class="badge-custom" style="background:${sc.split(';')[0].split('background:').pop()};color:${sc.split('color:').pop()};text-transform:capitalize">${r.source||'—'}</span></td>
      <td style="font-size:13px;max-width:180px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${r.description||'—'}</td>
      <td class="mono" style="font-size:12px;color:var(--text-muted)">${r.reference||'—'}</td>
      <td style="font-size:11px;color:var(--text-muted)">${getFYName(r.fiscal_year_id)}</td>
      <td style="font-weight:800;color:var(--success);font-size:14px">${fmtMoney(r.amount)}</td>
      <td>
        <div class="d-flex gap-1">
          <button class="btn-icon edit"   onclick="openIncomeForm(${r.id})"><i class="bi bi-pencil"></i></button>
          <button class="btn-icon delete" onclick="deleteIncome(${r.id})"><i class="bi bi-trash3"></i></button>
        </div>
      </td>
    </tr>`;
  }).join('')
  : `<tr><td colspan="9"><div class="empty-state"><i class="bi bi-graph-up-arrow"></i><p>No income records found</p></div></td></tr>`;

  const pag = document.getElementById('ir-pagination'); if(pag) pag.innerHTML=buildPagination(total,page,perPage,'goIrPage');
}
window.goIrPage = function(p) { irState.page = p; renderIncomeTable(); };

window.openIncomeForm = function(id) {
  const records = DB.get('income_records');
  const r = id ? records.find(x => x.id === id) : null;
  const currentFY = getCurrentFY();
  const body = `
    <div class="row g-3">
      <div class="col-md-6">
        <label class="form-label-custom">Date *</label>
        <input type="date" class="form-control-custom" id="irf-date" value="${r?.record_date||new Date().toISOString().slice(0,10)}">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Fiscal Year *</label>
        <select class="form-select-custom" id="irf-fy">${getFYOptions(r?.fiscal_year_id||currentFY?.id)}</select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Income Account *</label>
        <select class="form-select-custom" id="irf-account">
          <option value="">Select income account…</option>
          ${getLeafAccountOptions(r?.account_id, 4)}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Source *</label>
        <select class="form-select-custom" id="irf-source">
          ${['fee','donation','grant','misc'].map(s=>`<option value="${s}" ${s===(r?.source||'misc')?'selected':''}>${s.charAt(0).toUpperCase()+s.slice(1)}</option>`).join('')}
        </select>
      </div>
      <div class="col-12">
        <label class="form-label-custom">Description</label>
        <textarea class="form-control-custom" id="irf-desc" rows="2" placeholder="Income details…">${r?.description||''}</textarea>
      </div>
      <div class="col-md-4">
        <label class="form-label-custom">Amount (₨) *</label>
        <input type="number" class="form-control-custom" id="irf-amount" value="${r?.amount||''}" placeholder="0" min="0">
      </div>
      <div class="col-md-4">
        <label class="form-label-custom">Reference No</label>
        <input type="text" class="form-control-custom" id="irf-ref" value="${r?.reference||''}" placeholder="Cheque / voucher no">
      </div>
      <div class="col-md-4">
        <label class="form-label-custom">Auto-post Journal?</label>
        <select class="form-select-custom" id="irf-journal">
          <option value="1">Yes — create JV</option>
          <option value="0">No</option>
        </select>
      </div>
    </div>`;

  openModal(r ? `Edit Income #${r.id}` : 'Add Income Record', body, () => {
    const date   = document.getElementById('irf-date').value;
    const fyId   = document.getElementById('irf-fy').value;
    const acctId = document.getElementById('irf-account').value;
    const amount = document.getElementById('irf-amount').value;
    if (!date||!acctId||!amount) { showToast('Date, account and amount required', 'danger'); return false; }

    let entryId = r?.entry_id || null;
    if (document.getElementById('irf-journal').value === '1') {
      const entries = DB.get('journal_entries');
      const lines   = DB.get('journal_lines');
      const jvId    = DB.nextId('journal_entries');
      const desc    = document.getElementById('irf-desc').value.trim();
      entries.push({ id:jvId, fiscal_year_id:parseInt(fyId), entry_no:nextJVNo(), entry_date:date, type:'receipt', reference:document.getElementById('irf-ref').value||'', description:desc, is_posted:true, created_by:1, created_at:new Date().toISOString() });
      lines.push({ id:DB.nextId('journal_lines'),   entry_id:jvId, account_id:102,          debit:parseFloat(amount), credit:0,              narration:desc });
      lines.push({ id:DB.nextId('journal_lines')+1, entry_id:jvId, account_id:parseInt(acctId), debit:0, credit:parseFloat(amount),         narration:desc });
      DB.set('journal_entries', entries); DB.set('journal_lines', lines);
      entryId = jvId;
    }

    const record = {
      id:            r?.id || DB.nextId('income_records'),
      entry_id:      entryId,
      account_id:    parseInt(acctId),
      fiscal_year_id:parseInt(fyId),
      student_id:    null, challan_id: null,
      record_date:   date,
      source:        document.getElementById('irf-source').value,
      amount:        parseFloat(amount),
      reference:     document.getElementById('irf-ref').value.trim(),
      description:   document.getElementById('irf-desc').value.trim(),
      record_no:     r?.record_no || nextIRNo(),
      created_at:    r?.created_at || new Date().toISOString(),
    };
    if (r) { const idx = records.findIndex(x => x.id === id); records[idx] = record; }
    else   records.push(record);
    DB.set('income_records', records);
    showToast(r ? 'Income updated' : 'Income recorded', 'success');
    logActivity(`Income: ${fmtMoney(amount)} (${record.source})`, 'graph-up-arrow', '#d1fae5', '#059669');
    renderIncomeTable(); renderIncomeSummary();
    return true;
  });
};

window.deleteIncome = function(id) {
  confirmDelete('Delete this income record?', () => {
    DB.set('income_records', DB.get('income_records').filter(x => x.id !== id));
    showToast('Record deleted', 'danger');
    renderIncomeTable(); renderIncomeSummary();
  });
};

window.exportIncomeCSV = function() {
  const data = getIrFilteredData();
  if (!data.length) { showToast('No data', 'warning'); return; }
  const headers = ['Record No','Date','Account','Source','Description','Reference','FY','Amount'];
  const rows = data.map(r => [r.record_no||`IR-${r.id}`,r.record_date,getAccountShortName(r.account_id),r.source,r.description,r.reference,getFYName(r.fiscal_year_id),r.amount].map(v=>`"${v??''}"`).join(','));
  const csv  = [headers.join(','), ...rows].join('\n');
  const el   = document.createElement('a'); el.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  el.download = `income_${new Date().toISOString().slice(0,10)}.csv`; el.click();
  showToast('Income exported', 'success');
};


// ══════════════════════════════════════════════════════════════
//  5. ACCOUNTS REPORTS
//     Trial Balance | Income Statement | Balance Sheet
//     Expense Analysis | Budget vs Actual | Category-wise
// ══════════════════════════════════════════════════════════════
window.init_reports = function() {
  // Reports may already be initialized by finance.js —
  // extend it with accounting reports tab
  const root = document.getElementById('reports-root');
  if (!root) return;

  // Add accounting tabs to existing report tabs
  const existingTabs = root.querySelector('.d-flex.gap-2');
  if (existingTabs) {
    existingTabs.insertAdjacentHTML('beforeend', `
      <span style="width:1px;height:28px;background:var(--border);align-self:center"></span>
      ${[
        ['trial-balance','Trial Balance','table'],
        ['income-stmt','Income Statement','bar-chart'],
        ['balance-sheet','Balance Sheet','building'],
        ['expense-analysis','Expense Analysis','pie-chart-fill'],
        ['budget-actual','Budget vs Actual','graph-up'],
      ].map(([id,label,icon]) => `
        <button class="filter-pill" id="rpt-tab-${id}" onclick="showReport('${id}')">
          <i class="bi bi-${icon}"></i> ${label}
        </button>`).join('')}`);
  }

  // Register handlers for new report types
  const origShowReport = window.showReport;
  window.showReport = function(type) {
    const acctTypes = ['trial-balance','income-stmt','balance-sheet','expense-analysis','budget-actual'];
    if (acctTypes.includes(type)) {
      document.querySelectorAll('[id^="rpt-tab-"]').forEach(b => b.classList.remove('active'));
      const tab = document.getElementById(`rpt-tab-${type}`);
      if (tab) tab.classList.add('active');
      const filterInner = document.getElementById('rpt-filter-inner');
      const output      = document.getElementById('rpt-output');
      const fyFilter    = `
        <div class="col-sm-3 col-lg-2">
          <label class="form-label-custom">Fiscal Year</label>
          <select class="form-select-custom" id="rf-fy">${getFYOptions(getCurrentFY()?.id)}</select>
        </div>`;
      if (type === 'trial-balance') {
        filterInner.innerHTML = fyFilter + `<div class="col-auto"><button class="btn-primary-custom" onclick="renderTrialBalance()"><i class="bi bi-funnel"></i> Generate</button></div>
          <div class="col-auto"><button class="btn-outline-custom" onclick="exportAcctReportCSV('tb')"><i class="bi bi-download"></i> CSV</button></div>`;
        renderTrialBalance();
      } else if (type === 'income-stmt') {
        filterInner.innerHTML = fyFilter + `<div class="col-auto"><button class="btn-primary-custom" onclick="renderIncomeStatement()"><i class="bi bi-funnel"></i> Generate</button></div>`;
        renderIncomeStatement();
      } else if (type === 'balance-sheet') {
        filterInner.innerHTML = fyFilter + `<div class="col-auto"><button class="btn-primary-custom" onclick="renderBalanceSheet()"><i class="bi bi-funnel"></i> Generate</button></div>`;
        renderBalanceSheet();
      } else if (type === 'expense-analysis') {
        filterInner.innerHTML = fyFilter + `
          <div class="col-sm-3 col-lg-2">
            <label class="form-label-custom">From</label>
            <input type="date" class="form-control-custom" id="rf-from">
          </div>
          <div class="col-sm-3 col-lg-2">
            <label class="form-label-custom">To</label>
            <input type="date" class="form-control-custom" id="rf-to">
          </div>
          <div class="col-auto"><button class="btn-primary-custom" onclick="renderExpenseAnalysis()"><i class="bi bi-funnel"></i> Generate</button></div>`;
        renderExpenseAnalysis();
      } else if (type === 'budget-actual') {
        filterInner.innerHTML = fyFilter + `<div class="col-auto"><button class="btn-primary-custom" onclick="renderBudgetActual()"><i class="bi bi-funnel"></i> Generate</button></div>
          <div class="col-auto"><button class="btn-outline-custom" onclick="openBudgetForm()"><i class="bi bi-plus-lg"></i> Set Budget</button></div>`;
        renderBudgetActual();
      }
    } else {
      origShowReport(type);
    }
  };
};

// ── TRIAL BALANCE ─────────────────────────────────────────────
window.renderTrialBalance = function() {
  const fyId    = document.getElementById('rf-fy')?.value;
  const lines   = DB.get('journal_lines');
  const entries = DB.get('journal_entries');
  const fyLines = fyId ? lines.filter(l => {
    const e = entries.find(x => x.id === l.entry_id);
    return e?.fiscal_year_id == fyId;
  }) : lines;

  const accounts = DB.get('accounts').filter(a => a.is_leaf);
  const rows = [];
  let totalDr = 0, totalCr = 0;

  accounts.forEach(a => {
    const acctLines = fyLines.filter(l => l.account_id === a.id);
    if (!acctLines.length) return;
    const dr  = acctLines.reduce((s,l) => s + parseFloat(l.debit||0), 0);
    const cr  = acctLines.reduce((s,l) => s + parseFloat(l.credit||0), 0);
    const type = DB.get('account_types').find(t => t.id === a.type_id);
    const bal  = type?.normal_balance === 'debit' ? dr - cr : cr - dr;
    totalDr += dr; totalCr += cr;
    rows.push({ a, dr, cr, bal, type });
  });

  document.getElementById('rpt-output').innerHTML = `
    <div class="card" id="tb-card">
      <div class="card-header-custom">
        <i class="bi bi-table" style="color:var(--primary)"></i>
        <span class="card-title">Trial Balance</span>
        <span style="font-size:12px;color:var(--text-muted);margin-left:4px">${getFYName(fyId)}</span>
      </div>
      <div style="overflow-x:auto"><table class="table-custom" id="rpt-tb-table">
        <thead>
          <tr>
            <th>Code</th><th>Account Name</th><th>Type</th>
            <th style="text-align:right">Debit (Dr)</th>
            <th style="text-align:right">Credit (Cr)</th>
            <th style="text-align:right">Balance</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map(r => `<tr>
            <td class="mono" style="font-size:12px;color:var(--primary)">${r.a.code}</td>
            <td style="font-weight:500">${r.a.name}</td>
            <td style="font-size:12px;color:var(--text-muted)">${r.type?.name||'—'}</td>
            <td style="text-align:right;font-family:monospace">${r.dr > 0 ? fmtMoney(r.dr) : '—'}</td>
            <td style="text-align:right;font-family:monospace">${r.cr > 0 ? fmtMoney(r.cr) : '—'}</td>
            <td style="text-align:right;font-weight:700;color:${r.bal >= 0 ? 'var(--text-main)' : 'var(--danger)'}">${fmtMoney(Math.abs(r.bal))} ${r.bal < 0 ? 'Cr' : 'Dr'}</td>
          </tr>`).join('')}
          ${!rows.length ? `<tr><td colspan="6"><div class="empty-state"><i class="bi bi-table"></i><p>No journal entries for this period</p></div></td></tr>` : ''}
        </tbody>
        ${rows.length ? `<tfoot>
          <tr style="font-weight:800;background:#f0f9ff;font-size:14px">
            <td colspan="3">TOTAL</td>
            <td style="text-align:right;color:var(--primary)">${fmtMoney(totalDr)}</td>
            <td style="text-align:right;color:var(--primary)">${fmtMoney(totalCr)}</td>
            <td style="text-align:right;color:${Math.abs(totalDr-totalCr)<0.01?'var(--success)':'var(--danger)'}">
              ${Math.abs(totalDr-totalCr)<0.01 ? '✓ Balanced' : fmtMoney(Math.abs(totalDr-totalCr))+' Diff'}
            </td>
          </tr>
        </tfoot>` : ''}
      </table></div>
    </div>`;
};

// ── INCOME STATEMENT ──────────────────────────────────────────
window.renderIncomeStatement = function() {
  const fyId    = document.getElementById('rf-fy')?.value;
  const lines   = DB.get('journal_lines');
  const entries = DB.get('journal_entries');
  const fyLines = fyId ? lines.filter(l => entries.find(x=>x.id===l.entry_id)?.fiscal_year_id == fyId) : lines;
  const types   = DB.get('account_types');
  const accounts= DB.get('accounts');

  function sumType(typeId) {
    const leafIds = accounts.filter(a => a.type_id === typeId && a.is_leaf).map(a => a.id);
    return leafIds.reduce((s, aid) => {
      const acctLines = fyLines.filter(l => l.account_id === aid);
      const dr = acctLines.reduce((x,l) => x + parseFloat(l.debit||0), 0);
      const cr = acctLines.reduce((x,l) => x + parseFloat(l.credit||0), 0);
      const type = types.find(t => t.id === typeId);
      return s + (type?.normal_balance === 'credit' ? cr - dr : dr - cr);
    }, 0);
  }

  function groupByParent(typeId) {
    const groups = accounts.filter(a => a.type_id === typeId && !a.is_leaf && a.depth >= 1);
    return groups.map(g => {
      const leafIds = accounts.filter(a => a.type_id === typeId && a.is_leaf && isDescendant(a.id, g.id)).map(a => a.id);
      const total   = leafIds.reduce((s, aid) => {
        const al = fyLines.filter(l => l.account_id === aid);
        const dr = al.reduce((x,l)=>x+parseFloat(l.debit||0),0);
        const cr = al.reduce((x,l)=>x+parseFloat(l.credit||0),0);
        const type = types.find(t => t.id === typeId);
        return s + (type?.normal_balance === 'credit' ? cr - dr : dr - cr);
      }, 0);
      return { g, total };
    }).filter(x => Math.abs(x.total) > 0);
  }

  function isDescendant(leafId, groupId) {
    let current = DB.get('accounts').find(x => x.id === leafId);
    while (current) {
      if (current.parent_id === groupId) return true;
      current = DB.get('accounts').find(x => x.id === current.parent_id);
    }
    return false;
  }

  const totalIncome   = sumType(4);
  const totalExpense  = sumType(5);
  const netProfit     = totalIncome - totalExpense;
  const incomeGroups  = groupByParent(4);
  const expenseGroups = groupByParent(5);

  // Also add fee payments
  const feeIncome = DB.get('payments').filter(p => {
    if (!fyId) return true;
    const c = DB.get('challans').find(x => x.id === p.challan_id);
    // approximate: include all fee payments
    return true;
  }).reduce((s,p)=>s+parseFloat(p.amount_paid||0),0);

  document.getElementById('rpt-output').innerHTML = `
    <div class="row g-3">
      <!-- Summary cards -->
      <div class="col-md-4"><div class="stat-card">
        <div class="stat-icon green"><i class="bi bi-graph-up-arrow"></i></div>
        <div><div class="stat-value">${fmtMoney(totalIncome+feeIncome)}</div><div class="stat-label">Total Income</div></div>
      </div></div>
      <div class="col-md-4"><div class="stat-card">
        <div class="stat-icon red"><i class="bi bi-graph-down-arrow"></i></div>
        <div><div class="stat-value">${fmtMoney(totalExpense)}</div><div class="stat-label">Total Expenses</div></div>
      </div></div>
      <div class="col-md-4"><div class="stat-card">
        <div class="stat-icon ${netProfit>=0?'teal':'red'}"><i class="bi bi-${netProfit>=0?'emoji-smile':'emoji-frown'}"></i></div>
        <div><div class="stat-value" style="color:${netProfit>=0?'var(--success)':'var(--danger)'}">${fmtMoney(Math.abs(netProfit+feeIncome))}</div>
        <div class="stat-label">${netProfit+feeIncome>=0?'Net Profit':'Net Loss'}</div></div>
      </div></div>

      <!-- Statement -->
      <div class="col-md-6">
        <div class="card">
          <div class="card-header-custom" style="background:#f0fdf4">
            <i class="bi bi-graph-up-arrow" style="color:var(--success)"></i>
            <span class="card-title" style="color:var(--success)">Income</span>
          </div>
          <table class="table-custom">
            <tbody>
              <tr style="background:#f8fafc"><td style="font-size:11px;font-weight:700;color:var(--text-muted);letter-spacing:.5px;text-transform:uppercase">Fee Collections (Payments)</td><td style="text-align:right;font-weight:700;color:var(--success)">${fmtMoney(feeIncome)}</td></tr>
              ${incomeGroups.map(({g,total}) => `<tr><td style="padding-left:16px">${g.name}</td><td style="text-align:right;font-weight:600;color:var(--success)">${fmtMoney(total)}</td></tr>`).join('')}
              <tr style="background:#f0fdf4;font-weight:800"><td>Total Income</td><td style="text-align:right;color:var(--success)">${fmtMoney(totalIncome+feeIncome)}</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <div class="col-md-6">
        <div class="card">
          <div class="card-header-custom" style="background:#fff5f5">
            <i class="bi bi-graph-down-arrow" style="color:var(--danger)"></i>
            <span class="card-title" style="color:var(--danger)">Expenses</span>
          </div>
          <table class="table-custom">
            <tbody>
              ${expenseGroups.map(({g,total}) => `<tr><td style="padding-left:16px">${g.name}</td><td style="text-align:right;font-weight:600;color:var(--danger)">${fmtMoney(total)}</td></tr>`).join('')}
              ${!expenseGroups.length ? `<tr><td colspan="2" style="color:var(--text-muted);font-size:12px;text-align:center;padding:16px">No expense entries yet</td></tr>` : ''}
              <tr style="background:#fff5f5;font-weight:800"><td>Total Expenses</td><td style="text-align:right;color:var(--danger)">${fmtMoney(totalExpense)}</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Net result -->
      <div class="col-12">
        <div style="background:${netProfit+feeIncome>=0?'#f0fdf4':'#fff5f5'};border-radius:12px;padding:20px;display:flex;justify-content:space-between;align-items:center">
          <span style="font-size:16px;font-weight:800">${netProfit+feeIncome>=0?'Net Profit':'Net Loss'} — ${getFYName(fyId)}</span>
          <span style="font-size:28px;font-weight:800;color:${netProfit+feeIncome>=0?'var(--success)':'var(--danger)'}">${fmtMoney(Math.abs(netProfit+feeIncome))}</span>
        </div>
      </div>
    </div>`;
};

// ── BALANCE SHEET ─────────────────────────────────────────────
window.renderBalanceSheet = function() {
  const accounts = DB.get('accounts');
  const types    = DB.get('account_types');
  const lines    = DB.get('journal_lines');

  function getBalance(typeId) {
    const leafIds = accounts.filter(a => a.type_id === typeId && a.is_leaf).map(a => a.id);
    return leafIds.reduce((s, aid) => {
      const al  = lines.filter(l => l.account_id === aid);
      const dr  = al.reduce((x,l)=>x+parseFloat(l.debit||0),0);
      const cr  = al.reduce((x,l)=>x+parseFloat(l.credit||0),0);
      const typ = types.find(t => t.id === typeId);
      return s + (typ?.normal_balance === 'debit' ? dr - cr : cr - dr);
    }, 0);
  }

  function getGroupRows(typeId) {
    const groups = accounts.filter(a => a.type_id === typeId && a.depth >= 1);
    return groups.filter(g => {
      const al = lines.filter(l => accounts.some(a => a.id === l.account_id && a.type_id === typeId));
      return true;
    }).map(g => {
      const leafIds = accounts.filter(a => a.type_id === typeId && a.is_leaf && a.parent_id === g.id).map(a => a.id);
      const total = leafIds.reduce((s, aid) => {
        const al  = lines.filter(l => l.account_id === aid);
        const dr  = al.reduce((x,l)=>x+parseFloat(l.debit||0),0);
        const cr  = al.reduce((x,l)=>x+parseFloat(l.credit||0),0);
        const typ = types.find(t => t.id === typeId);
        return s + (typ?.normal_balance === 'debit' ? dr - cr : cr - dr);
      }, 0);
      return { g, total };
    }).filter(x => Math.abs(x.total) > 0.01);
  }

  const assets      = getBalance(1);
  const liabilities = getBalance(2);
  const equity      = getBalance(3);

  const bsSection = (typeId, title, color) => {
    const groups = getGroupRows(typeId);
    const total  = getBalance(typeId);
    return `<div class="card mb-2">
      <div class="card-header-custom" style="background:${color}15">
        <span class="card-title" style="color:${color}">${title}</span>
        <span style="margin-left:auto;font-weight:800;color:${color}">${fmtMoney(total)}</span>
      </div>
      <table class="table-custom">
        <tbody>
          ${groups.map(({g,total}) => `<tr>
            <td style="padding-left:20px;font-size:13px">${g.name}</td>
            <td style="text-align:right;font-weight:600">${fmtMoney(total)}</td>
          </tr>`).join('')}
          ${!groups.length?`<tr><td colspan="2" style="text-align:center;color:var(--text-muted);font-size:12px;padding:12px">No entries</td></tr>`:''}
          <tr style="font-weight:800;background:${color}08">
            <td>Total ${title}</td>
            <td style="text-align:right;color:${color}">${fmtMoney(total)}</td>
          </tr>
        </tbody>
      </table>
    </div>`;
  };

  document.getElementById('rpt-output').innerHTML = `
    <div class="row g-3">
      <div class="col-md-6">
        <h6 style="font-weight:800;margin-bottom:10px">ASSETS</h6>
        ${bsSection(1,'Current & Fixed Assets','#1d4ed8')}
        <div style="padding:12px;background:#dbeafe;border-radius:10px;display:flex;justify-content:space-between;font-weight:800">
          <span>TOTAL ASSETS</span><span style="color:#1d4ed8">${fmtMoney(assets)}</span>
        </div>
      </div>
      <div class="col-md-6">
        <h6 style="font-weight:800;margin-bottom:10px">LIABILITIES & EQUITY</h6>
        ${bsSection(2,'Liabilities','#dc2626')}
        ${bsSection(3,'Equity','#7c3aed')}
        <div style="padding:12px;background:#ede9fe;border-radius:10px;display:flex;justify-content:space-between;font-weight:800">
          <span>TOTAL L + E</span><span style="color:#7c3aed">${fmtMoney(liabilities+equity)}</span>
        </div>
        <div style="margin-top:10px;padding:10px;border-radius:8px;background:${Math.abs(assets-(liabilities+equity))<1?'#d1fae5':'#fee2e2'};font-size:13px;font-weight:600;text-align:center;color:${Math.abs(assets-(liabilities+equity))<1?'var(--success)':'var(--danger)'}">
          ${Math.abs(assets-(liabilities+equity))<1 ? '✓ Balance Sheet is Balanced' : `⚠ Difference: ${fmtMoney(Math.abs(assets-(liabilities+equity)))}`}
        </div>
      </div>
    </div>`;
};

// ── EXPENSE ANALYSIS ──────────────────────────────────────────
window.renderExpenseAnalysis = function() {
  let vouchers = DB.get('expense_vouchers').filter(v => v.status === 'paid');
  const fyId   = document.getElementById('rf-fy')?.value;
  const from   = document.getElementById('rf-from')?.value;
  const to     = document.getElementById('rf-to')?.value;
  if (fyId) vouchers = vouchers.filter(v => v.fiscal_year_id == fyId);
  if (from) vouchers = vouchers.filter(v => v.voucher_date >= from);
  if (to)   vouchers = vouchers.filter(v => v.voucher_date <= to);

  const totalExp = vouchers.reduce((s,v)=>s+parseFloat(v.amount||0),0);

  // Group by root category
  function getRootCat(catId) {
    let cat = DB.get('expense_categories').find(x => x.id == catId);
    while (cat?.parent_id != null) cat = DB.get('expense_categories').find(x => x.id === cat.parent_id);
    return cat;
  }
  const byRoot = {};
  vouchers.forEach(v => {
    const root = getRootCat(v.category_id);
    const key  = root?.id || 0;
    if (!byRoot[key]) byRoot[key] = { name: root?.name || 'Uncategorised', total: 0, count: 0 };
    byRoot[key].total += parseFloat(v.amount||0);
    byRoot[key].count++;
  });

  // Group by leaf category
  const byLeaf = {};
  vouchers.forEach(v => {
    const cat = DB.get('expense_categories').find(x => x.id == v.category_id);
    const key = cat?.id || 0;
    if (!byLeaf[key]) byLeaf[key] = { name: cat?.name || '?', total: 0, count: 0 };
    byLeaf[key].total += parseFloat(v.amount||0);
    byLeaf[key].count++;
  });

  const colors = ['#1a56db','#059669','#7c3aed','#d97706','#dc2626','#0f766e','#be185d','#92400e'];

  document.getElementById('rpt-output').innerHTML = `
    <div class="row g-3 mb-3">
      <div class="col-6 col-md-3"><div class="stat-card">
        <div class="stat-icon red"><i class="bi bi-journal-text"></i></div>
        <div><div class="stat-value">${fmtMoney(totalExp)}</div><div class="stat-label">Total Paid Expenses</div></div>
      </div></div>
      <div class="col-6 col-md-3"><div class="stat-card">
        <div class="stat-icon orange"><i class="bi bi-hash"></i></div>
        <div><div class="stat-value">${vouchers.length}</div><div class="stat-label">Vouchers</div></div>
      </div></div>
      <div class="col-6 col-md-3"><div class="stat-card">
        <div class="stat-icon purple"><i class="bi bi-tags"></i></div>
        <div><div class="stat-value">${Object.keys(byRoot).length}</div><div class="stat-label">Expense Groups</div></div>
      </div></div>
    </div>

    <!-- Category breakdown -->
    <div class="row g-3">
      <div class="col-md-6">
        <div class="card">
          <div class="card-header-custom"><i class="bi bi-pie-chart-fill" style="color:var(--danger)"></i><span class="card-title">By Category Group</span></div>
          <div class="card-body-custom">
            ${Object.entries(byRoot).sort((a,b)=>b[1].total-a[1].total).map(([,v],i) => {
              const pct = totalExp>0?Math.round(v.total/totalExp*100):0;
              return `<div style="margin-bottom:12px">
                <div style="display:flex;justify-content:space-between;margin-bottom:4px">
                  <span style="font-size:13px;font-weight:600">${v.name}</span>
                  <span style="font-size:13px;font-weight:700;color:${colors[i%colors.length]}">${pct}% — ${fmtMoney(v.total)}</span>
                </div>
                <div style="background:var(--body-bg);height:10px;border-radius:5px">
                  <div style="background:${colors[i%colors.length]};height:10px;border-radius:5px;width:${pct}%"></div>
                </div>
                <div style="font-size:11px;color:var(--text-muted);margin-top:2px">${v.count} vouchers</div>
              </div>`;
            }).join('')}
            ${!Object.keys(byRoot).length?`<div class="empty-state"><i class="bi bi-journal-text"></i><p>No paid expenses</p></div>`:''}
          </div>
        </div>
      </div>
      <div class="col-md-6">
        <div class="card">
          <div class="card-header-custom"><i class="bi bi-list-ul" style="color:var(--danger)"></i><span class="card-title">By Sub-Category</span></div>
          <div style="overflow-x:auto"><table class="table-custom">
            <thead><tr><th>Category</th><th>Vouchers</th><th style="text-align:right">Amount</th><th>%</th></tr></thead>
            <tbody>
              ${Object.entries(byLeaf).sort((a,b)=>b[1].total-a[1].total).map(([,v],i) => {
                const pct = totalExp>0?Math.round(v.total/totalExp*100):0;
                return `<tr>
                  <td style="font-size:13px;font-weight:500">${v.name}</td>
                  <td style="font-size:12px">${v.count}</td>
                  <td style="text-align:right;font-weight:700;color:var(--danger)">${fmtMoney(v.total)}</td>
                  <td>
                    <div style="display:flex;align-items:center;gap:6px">
                      <div style="background:var(--body-bg);height:6px;border-radius:3px;width:50px">
                        <div style="background:${colors[i%colors.length]};height:6px;border-radius:3px;width:${pct}%"></div>
                      </div>
                      <span style="font-size:12px">${pct}%</span>
                    </div>
                  </td>
                </tr>`;
              }).join('')}
              ${!Object.keys(byLeaf).length?`<tr><td colspan="4"><div class="empty-state"><i class="bi bi-inbox"></i><p>No data</p></div></td></tr>`:''}
            </tbody>
            <tfoot><tr style="font-weight:800;background:#fff5f5">
              <td colspan="2">TOTAL</td>
              <td style="text-align:right;color:var(--danger)">${fmtMoney(totalExp)}</td>
              <td>100%</td>
            </tr></tfoot>
          </table></div>
        </div>
      </div>
    </div>`;
};

// ── BUDGET VS ACTUAL ──────────────────────────────────────────
window.renderBudgetActual = function() {
  const fyId    = document.getElementById('rf-fy')?.value;
  const budgets = DB.get('budget_heads').filter(b => !fyId || b.fiscal_year_id == fyId);
  const vouchers = DB.get('expense_vouchers').filter(v => v.status === 'paid' && (!fyId || v.fiscal_year_id == fyId));
  const accounts = DB.get('accounts');

  const rows = budgets.map(b => {
    const acct   = accounts.find(x => x.id === b.account_id);
    const actual = vouchers.filter(v => {
      const cat = DB.get('expense_categories').find(x => x.id == v.category_id);
      return cat?.account_id === b.account_id;
    }).reduce((s,v)=>s+parseFloat(v.amount||0),0);
    const variance = b.allocated - actual;
    const pct      = b.allocated > 0 ? Math.round(actual/b.allocated*100) : 0;
    return { b, acct, actual, variance, pct };
  });

  const totalBudget = budgets.reduce((s,b)=>s+parseFloat(b.allocated||0),0);
  const totalActual = rows.reduce((s,r)=>s+r.actual,0);

  document.getElementById('rpt-output').innerHTML = `
    <div class="row g-3 mb-3">
      <div class="col-6 col-md-3"><div class="stat-card">
        <div class="stat-icon blue"><i class="bi bi-clipboard-data"></i></div>
        <div><div class="stat-value">${fmtMoney(totalBudget)}</div><div class="stat-label">Total Budget</div></div>
      </div></div>
      <div class="col-6 col-md-3"><div class="stat-card">
        <div class="stat-icon red"><i class="bi bi-cash"></i></div>
        <div><div class="stat-value">${fmtMoney(totalActual)}</div><div class="stat-label">Actual Spent</div></div>
      </div></div>
      <div class="col-6 col-md-3"><div class="stat-card">
        <div class="stat-icon ${totalBudget-totalActual>=0?'green':'red'}"><i class="bi bi-graph-up"></i></div>
        <div><div class="stat-value" style="color:${totalBudget-totalActual>=0?'var(--success)':'var(--danger)'}">${fmtMoney(Math.abs(totalBudget-totalActual))}</div>
          <div class="stat-label">${totalBudget-totalActual>=0?'Under Budget':'Over Budget'}</div></div>
      </div></div>
      <div class="col-6 col-md-3"><div class="stat-card">
        <div class="stat-icon purple"><i class="bi bi-percent"></i></div>
        <div><div class="stat-value">${totalBudget>0?Math.round(totalActual/totalBudget*100):0}%</div><div class="stat-label">Budget Utilisation</div></div>
      </div></div>
    </div>
    <div class="card">
      <div class="card-header-custom">
        <i class="bi bi-graph-up" style="color:var(--primary)"></i>
        <span class="card-title">Budget vs Actual — ${getFYName(fyId)}</span>
      </div>
      <div style="overflow-x:auto"><table class="table-custom">
        <thead><tr><th>Account</th><th style="text-align:right">Budget</th><th style="text-align:right">Actual</th><th style="text-align:right">Variance</th><th>Utilisation</th></tr></thead>
        <tbody>
          ${rows.map(r => `<tr>
            <td>
              <div style="font-weight:600;font-size:13px">${r.acct?.name||'?'}</div>
              <div class="mono" style="font-size:11px;color:var(--text-muted)">${r.acct?.code||''}</div>
            </td>
            <td style="text-align:right;font-weight:600">${fmtMoney(r.b.allocated)}</td>
            <td style="text-align:right;font-weight:600;color:var(--danger)">${fmtMoney(r.actual)}</td>
            <td style="text-align:right;font-weight:700;color:${r.variance>=0?'var(--success)':'var(--danger)'}">${r.variance>=0?'+':'−'}${fmtMoney(Math.abs(r.variance))}</td>
            <td style="min-width:160px">
              <div style="display:flex;align-items:center;gap:8px">
                <div style="background:var(--body-bg);height:10px;border-radius:5px;flex:1">
                  <div style="background:${r.pct<=80?'var(--success)':r.pct<=100?'var(--warning)':'var(--danger)'};height:10px;border-radius:5px;width:${Math.min(r.pct,100)}%"></div>
                </div>
                <strong style="font-size:12px;color:${r.pct<=80?'var(--success)':r.pct<=100?'var(--warning)':'var(--danger)'};min-width:40px">${r.pct}%</strong>
              </div>
            </td>
          </tr>`).join('')}
          ${!rows.length?`<tr><td colspan="5"><div class="empty-state"><i class="bi bi-clipboard-data"></i><p>No budget heads defined. Click "Set Budget" to add.</p></div></td></tr>`:''}
        </tbody>
        ${rows.length?`<tfoot><tr style="font-weight:800;background:#f0f9ff">
          <td>TOTAL</td>
          <td style="text-align:right">${fmtMoney(totalBudget)}</td>
          <td style="text-align:right;color:var(--danger)">${fmtMoney(totalActual)}</td>
          <td style="text-align:right;color:${totalBudget-totalActual>=0?'var(--success)':'var(--danger)'}">${totalBudget-totalActual>=0?'+':'−'}${fmtMoney(Math.abs(totalBudget-totalActual))}</td>
          <td>${totalBudget>0?Math.round(totalActual/totalBudget*100):0}% used</td>
        </tr></tfoot>`:''}
      </table></div>
    </div>`;
};

window.openBudgetForm = function() {
  const currentFY = getCurrentFY();
  const body = `
    <div class="row g-3">
      <div class="col-md-6">
        <label class="form-label-custom">Fiscal Year *</label>
        <select class="form-select-custom" id="bf-fy">${getFYOptions(currentFY?.id)}</select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Expense Account *</label>
        <select class="form-select-custom" id="bf-account">
          <option value="">Select account…</option>
          ${getLeafAccountOptions(null, 5)}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Allocated Budget (₨) *</label>
        <input type="number" class="form-control-custom" id="bf-amount" placeholder="0" min="0">
      </div>
    </div>`;
  openModal('Set Budget Head', body, () => {
    const fyId   = document.getElementById('bf-fy').value;
    const acctId = document.getElementById('bf-account').value;
    const amount = document.getElementById('bf-amount').value;
    if (!fyId||!acctId||!amount) { showToast('All fields required', 'danger'); return false; }
    const budgets = DB.get('budget_heads');
    const existing = budgets.findIndex(b => b.account_id == acctId && b.fiscal_year_id == fyId);
    const record = { id: existing>=0?budgets[existing].id:DB.nextId('budget_heads'), account_id:parseInt(acctId), fiscal_year_id:parseInt(fyId), allocated:parseFloat(amount), created_at:new Date().toISOString() };
    if (existing >= 0) budgets[existing] = record; else budgets.push(record);
    DB.set('budget_heads', budgets);
    showToast('Budget head saved', 'success');
    renderBudgetActual();
    return true;
  });
};

// ── EXPORT ACCOUNTING REPORTS ─────────────────────────────────
window.exportAcctReportCSV = function(type) {
  if (type === 'tb') {
    const table = document.getElementById('rpt-tb-table');
    if (!table) { showToast('Generate Trial Balance first', 'warning'); return; }
    const headers = ['Code','Account','Type','Debit','Credit','Balance'];
    const rows = [];
    table.querySelectorAll('tbody tr').forEach(tr => {
      const tds = tr.querySelectorAll('td');
      if (tds.length >= 5) rows.push(Array.from(tds).map(td => td.textContent.trim()));
    });
    const csv = [headers.join(','), ...rows.map(r => r.map(v=>`"${v}"`).join(','))].join('\n');
    const el  = document.createElement('a'); el.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
    el.download = `trial_balance_${new Date().toISOString().slice(0,10)}.csv`; el.click();
    showToast('Trial Balance exported', 'success');
  }
};

// ── FISCAL YEAR MANAGEMENT ────────────────────────────────────
window.init_sessions = function() {
  // Attach fiscal year management to sessions page
  const root = document.getElementById('sessions-root');
  if (!root) return;
  root.innerHTML = `
    <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
      <div>
        <h5 style="font-weight:800;margin:0">Academic Sessions & Fiscal Years</h5>
        <div style="font-size:12px;color:var(--text-muted)">Manage admission sessions and accounting fiscal years</div>
      </div>
    </div>
    <div class="row g-3">
      <div class="col-lg-6">
        <div class="card">
          <div class="card-header-custom">
            <i class="bi bi-calendar3" style="color:var(--primary)"></i>
            <span class="card-title">Admission Sessions</span>
            <button class="btn-primary-custom ms-auto" style="font-size:12px;padding:6px 12px" onclick="openSessionForm()">
              <i class="bi bi-plus-lg"></i> Add Session
            </button>
          </div>
          <div style="overflow-x:auto"><table class="table-custom">
            <thead><tr><th>Name</th><th>Start</th><th>End</th><th>Active</th><th></th></tr></thead>
            <tbody id="sessions-table-body"></tbody>
          </table></div>
        </div>
      </div>
      <div class="col-lg-6">
        <div class="card">
          <div class="card-header-custom">
            <i class="bi bi-calendar-range" style="color:var(--accent)"></i>
            <span class="card-title">Fiscal Years</span>
            <button class="btn-primary-custom ms-auto" style="font-size:12px;padding:6px 12px" onclick="openFiscalYearForm()">
              <i class="bi bi-plus-lg"></i> Add FY
            </button>
          </div>
          <div style="overflow-x:auto"><table class="table-custom">
            <thead><tr><th>Label</th><th>Start</th><th>End</th><th>Current</th><th>Closed</th><th></th></tr></thead>
            <tbody id="fy-table-body"></tbody>
          </table></div>
        </div>
      </div>
    </div>`;
  renderSessionsTable(); renderFiscalYearsTable();
};

function renderSessionsTable() {
  const data  = DB.get('sessions');
  const tbody = document.getElementById('sessions-table-body');
  if (!tbody) return;
  tbody.innerHTML = data.map(s => `<tr>
    <td><strong>${s.name}</strong></td>
    <td style="font-size:12px">${fmtDate(s.start_date)}</td>
    <td style="font-size:12px">${fmtDate(s.end_date)}</td>
    <td>${s.is_active?'<span class="badge-custom admitted">Active</span>':'<span class="badge-custom inactive">—</span>'}</td>
    <td>
      <button class="btn-icon edit" onclick="openSessionForm(${s.id})"><i class="bi bi-pencil"></i></button>
      <button class="btn-icon delete" onclick="deleteSession(${s.id})"><i class="bi bi-trash3"></i></button>
    </td>
  </tr>`).join('') || `<tr><td colspan="5"><div class="empty-state"><i class="bi bi-calendar3"></i><p>No sessions</p></div></td></tr>`;
}

function renderFiscalYearsTable() {
  const data  = DB.get('fiscal_years');
  const tbody = document.getElementById('fy-table-body');
  if (!tbody) return;
  tbody.innerHTML = data.map(f => `<tr>
    <td><strong>${f.label}</strong></td>
    <td style="font-size:12px">${fmtDate(f.start_date)}</td>
    <td style="font-size:12px">${fmtDate(f.end_date)}</td>
    <td>${f.is_current?'<span class="badge-custom admitted">Current</span>':'—'}</td>
    <td>${f.is_closed?'<span class="badge-custom rejected">Closed</span>':'<span class="badge-custom active">Open</span>'}</td>
    <td>
      <button class="btn-icon edit" onclick="openFiscalYearForm(${f.id})"><i class="bi bi-pencil"></i></button>
      ${!f.is_closed?`<button class="btn-icon" style="background:#fee2e2;color:#991b1b" onclick="closeFiscalYear(${f.id})" title="Close Year"><i class="bi bi-lock"></i></button>`:''}
    </td>
  </tr>`).join('') || `<tr><td colspan="6"><div class="empty-state"><i class="bi bi-calendar-range"></i><p>No fiscal years</p></div></td></tr>`;
}

window.openSessionForm = function(id) {
  const sessions = DB.get('sessions');
  const s = id ? sessions.find(x => x.id === id) : null;
  const body = `
    <div class="row g-3">
      <div class="col-12"><label class="form-label-custom">Session Name *</label>
        <input type="text" class="form-control-custom" id="sf-name" value="${s?.name||''}" placeholder="e.g. Spring 2025">
      </div>
      <div class="col-md-6"><label class="form-label-custom">Start Date</label>
        <input type="date" class="form-control-custom" id="sf-start" value="${s?.start_date||''}">
      </div>
      <div class="col-md-6"><label class="form-label-custom">End Date</label>
        <input type="date" class="form-control-custom" id="sf-end" value="${s?.end_date||''}">
      </div>
      <div class="col-md-6"><label class="form-label-custom">Active?</label>
        <select class="form-select-custom" id="sf-active">
          <option value="1" ${s?.is_active?'selected':''}>Yes</option>
          <option value="0" ${!s?.is_active?'selected':''}>No</option>
        </select>
      </div>
    </div>`;
  openModal(s?'Edit Session':'Add Session', body, () => {
    const name = document.getElementById('sf-name').value.trim();
    if (!name) { showToast('Name required','danger'); return false; }
    const record = { id:s?.id||DB.nextId('sessions'), name, start_date:document.getElementById('sf-start').value, end_date:document.getElementById('sf-end').value, is_active:document.getElementById('sf-active').value==='1' };
    if (s) { const idx=sessions.findIndex(x=>x.id===id); sessions[idx]=record; } else sessions.push(record);
    DB.set('sessions',sessions);
    showToast(s?'Session updated':'Session added','success');
    renderSessionsTable();
    return true;
  });
};

window.deleteSession = function(id) {
  confirmDelete('Delete this session?', () => {
    DB.set('sessions', DB.get('sessions').filter(x=>x.id!==id));
    showToast('Session deleted','danger');
    renderSessionsTable();
  });
};

window.openFiscalYearForm = function(id) {
  const fys = DB.get('fiscal_years');
  const f   = id ? fys.find(x=>x.id===id) : null;
  const body = `
    <div class="row g-3">
      <div class="col-12"><label class="form-label-custom">Label *</label>
        <input type="text" class="form-control-custom" id="fyf-label" value="${f?.label||''}" placeholder="e.g. FY 2025-26">
      </div>
      <div class="col-md-6"><label class="form-label-custom">Start Date *</label>
        <input type="date" class="form-control-custom" id="fyf-start" value="${f?.start_date||''}">
      </div>
      <div class="col-md-6"><label class="form-label-custom">End Date *</label>
        <input type="date" class="form-control-custom" id="fyf-end" value="${f?.end_date||''}">
      </div>
      <div class="col-md-6"><label class="form-label-custom">Set as Current?</label>
        <select class="form-select-custom" id="fyf-current">
          <option value="1" ${f?.is_current?'selected':''}>Yes</option>
          <option value="0" ${!f?.is_current?'selected':''}>No</option>
        </select>
      </div>
    </div>`;
  openModal(f?'Edit Fiscal Year':'Add Fiscal Year', body, () => {
    const label = document.getElementById('fyf-label').value.trim();
    const start = document.getElementById('fyf-start').value;
    const end   = document.getElementById('fyf-end').value;
    if (!label||!start||!end) { showToast('All fields required','danger'); return false; }
    const isCurrent = document.getElementById('fyf-current').value==='1';
    if (isCurrent) fys.forEach(x => x.is_current = false);
    const record = { id:f?.id||DB.nextId('fiscal_years'), label, start_date:start, end_date:end, is_current:isCurrent, is_closed:f?.is_closed||false };
    if (f) { const idx=fys.findIndex(x=>x.id===id); fys[idx]=record; } else fys.push(record);
    DB.set('fiscal_years',fys);
    showToast(f?'FY updated':'FY added','success');
    renderFiscalYearsTable();
    return true;
  });
};

window.closeFiscalYear = function(id) {
  confirmDelete('Close this fiscal year? No new entries will be allowed.', () => {
    const fys = DB.get('fiscal_years');
    const idx = fys.findIndex(x=>x.id===id);
    fys[idx].is_closed = true; fys[idx].is_current = false;
    DB.set('fiscal_years',fys);
    showToast('Fiscal year closed','success');
    renderFiscalYearsTable();
  });
};

// ── PROGRAMS & SETTINGS ───────────────────────────────────────
window.init_programs = function() {
  document.getElementById('programs-root').innerHTML = `
    <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
      <div><h5 style="font-weight:800;margin:0">Programs</h5></div>
      <button class="btn-primary-custom" onclick="openProgramForm()"><i class="bi bi-plus-lg"></i> Add Program</button>
    </div>
    <div class="card">
      <div style="overflow-x:auto"><table class="table-custom">
        <thead><tr><th>Name</th><th>Code</th><th>Level</th><th>Duration</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody id="prog-table-body"></tbody>
      </table></div>
    </div>`;
  renderProgramsTable();
};

function renderProgramsTable() {
  const data  = DB.get('programs');
  const tbody = document.getElementById('prog-table-body');
  if (!tbody) return;
  tbody.innerHTML = data.length ? data.map(p => `<tr>
    <td><strong>${p.name}</strong></td>
    <td><span class="mono" style="font-weight:700;color:var(--primary)">${p.code}</span></td>
    <td style="text-transform:capitalize;font-size:12px">${p.level||'—'}</td>
    <td style="font-size:12px">${p.duration_months?p.duration_months+' months':'—'}</td>
    <td><span class="badge-custom ${p.is_active?'admitted':'inactive'}">${p.is_active?'Active':'Inactive'}</span></td>
    <td>
      <button class="btn-icon edit" onclick="openProgramForm(${p.id})"><i class="bi bi-pencil"></i></button>
      <button class="btn-icon delete" onclick="deleteProgram(${p.id})"><i class="bi bi-trash3"></i></button>
    </td>
  </tr>`).join('') : `<tr><td colspan="6"><div class="empty-state"><i class="bi bi-book"></i><p>No programs</p></div></td></tr>`;
}

window.openProgramForm = function(id) {
  const programs = DB.get('programs');
  const p = id ? programs.find(x=>x.id===id) : null;
  const body = `
    <div class="row g-3">
      <div class="col-md-8"><label class="form-label-custom">Program Name *</label>
        <input type="text" class="form-control-custom" id="pf-name" value="${p?.name||''}" placeholder="e.g. Bachelor of Computer Science">
      </div>
      <div class="col-md-4"><label class="form-label-custom">Code *</label>
        <input type="text" class="form-control-custom" id="pf-code" value="${p?.code||''}" placeholder="BCS">
      </div>
      <div class="col-md-6"><label class="form-label-custom">Level</label>
        <select class="form-select-custom" id="pf-level">
          ${['certificate','diploma','bachelors','masters','phd'].map(l=>`<option value="${l}" ${l===p?.level?'selected':''}>${l.charAt(0).toUpperCase()+l.slice(1)}</option>`).join('')}
        </select>
      </div>
      <div class="col-md-3"><label class="form-label-custom">Duration (months)</label>
        <input type="number" class="form-control-custom" id="pf-dur" value="${p?.duration_months||''}" placeholder="24">
      </div>
      <div class="col-md-3"><label class="form-label-custom">Status</label>
        <select class="form-select-custom" id="pf-active">
          <option value="1" ${p?.is_active!==false?'selected':''}>Active</option>
          <option value="0" ${p?.is_active===false?'selected':''}>Inactive</option>
        </select>
      </div>
      <div class="col-12"><label class="form-label-custom">Description</label>
        <textarea class="form-control-custom" id="pf-desc" rows="2" placeholder="Optional…">${p?.description||''}</textarea>
      </div>
    </div>`;
  openModal(p?'Edit Program':'Add Program', body, () => {
    const name = document.getElementById('pf-name').value.trim();
    const code = document.getElementById('pf-code').value.trim();
    if (!name||!code) { showToast('Name and code required','danger'); return false; }
    const record = { id:p?.id||DB.nextId('programs'), name, code, level:document.getElementById('pf-level').value, duration_months:parseInt(document.getElementById('pf-dur').value)||null, is_active:document.getElementById('pf-active').value==='1', description:document.getElementById('pf-desc').value.trim() };
    if (p) { const idx=programs.findIndex(x=>x.id===id); programs[idx]=record; } else programs.push(record);
    DB.set('programs',programs);
    showToast(p?'Updated':'Added','success');
    renderProgramsTable();
    return true;
  });
};

window.deleteProgram = function(id) {
  confirmDelete('Delete this program?', () => {
    DB.set('programs', DB.get('programs').filter(x=>x.id!==id));
    showToast('Deleted','danger'); renderProgramsTable();
  });
};

// ── SETTINGS ──────────────────────────────────────────────────
window.init_settings = function() {
  const defaults = [
    { key:'institute_name',   value:'EduCore Institute',  group:'general',       type:'string' },
    { key:'institute_tagline',value:'Excellence in Education', group:'general',  type:'string' },
    { key:'institute_phone',  value:'051-XXXXXXX',        group:'general',       type:'string' },
    { key:'institute_email',  value:'info@educore.edu.pk',group:'general',       type:'string' },
    { key:'institute_address',value:'Rawalpindi, Pakistan',group:'general',      type:'string' },
    { key:'late_fee_enabled', value:'1',                  group:'finance',       type:'boolean' },
    { key:'default_grace_days',value:'5',                 group:'finance',       type:'integer' },
    { key:'smtp_host',        value:'',                   group:'notifications', type:'string' },
    { key:'smtp_email',       value:'',                   group:'notifications', type:'string' },
    { key:'currency_symbol',  value:'₨',                  group:'finance',       type:'string' },
    { key:'challan_footer',   value:'Please pay before due date to avoid late fee fine.', group:'finance', type:'string' },
  ];
  if (!DB.get('settings').length) DB.set('settings', defaults.map((s,i)=>({...s,id:i+1})));

  const settings = DB.get('settings');
  const groups   = [...new Set(settings.map(s=>s.group))];

  document.getElementById('settings-root').innerHTML = `
    <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
      <div><h5 style="font-weight:800;margin:0">System Settings</h5>
        <div style="font-size:12px;color:var(--text-muted)">All settings are dynamic and stored in localStorage</div>
      </div>
      <button class="btn-primary-custom" onclick="saveAllSettings()"><i class="bi bi-floppy"></i> Save Settings</button>
    </div>
    <div class="row g-3">
      ${groups.map(group => {
        const groupSettings = settings.filter(s=>s.group===group);
        return `<div class="col-md-6">
          <div class="card">
            <div class="card-header-custom">
              <i class="bi bi-${group==='general'?'building':group==='finance'?'cash':group==='notifications'?'bell':'gear'}" style="color:var(--primary)"></i>
              <span class="card-title" style="text-transform:capitalize">${group} Settings</span>
            </div>
            <div class="card-body-custom">
              ${groupSettings.map(s=>`
                <div class="mb-3">
                  <label class="form-label-custom">${s.key.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase())}</label>
                  ${s.type==='boolean'
                    ? `<select class="form-select-custom" data-key="${s.key}"><option value="1" ${s.value==='1'?'selected':''}>Enabled</option><option value="0" ${s.value!=='1'?'selected':''}>Disabled</option></select>`
                    : s.key.includes('address')||s.key.includes('footer')
                    ? `<textarea class="form-control-custom" data-key="${s.key}" rows="2">${s.value||''}</textarea>`
                    : `<input type="${s.key.includes('email')?'email':s.key.includes('password')?'password':'text'}" class="form-control-custom" data-key="${s.key}" value="${s.value||''}">`
                  }
                </div>`).join('')}
            </div>
          </div>
        </div>`;
      }).join('')}
    </div>`;
};

window.saveAllSettings = function() {
  const settings = DB.get('settings');
  document.querySelectorAll('[data-key]').forEach(el => {
    const idx = settings.findIndex(s=>s.key===el.dataset.key);
    if (idx>=0) settings[idx].value = el.value;
  });
  DB.set('settings', settings);
  showToast('Settings saved successfully', 'success');
};