// ============================================================
//  ADMISSIONS MODULE — admissions.js
//  Covers: Applications, Inquiries/Followups,
//          Interview Schedules, Students
//  Storage keys: applications, applicants, followups,
//                interview_schedules, students,
//                programs, sessions, inquiry_sources,
//                application_statuses
// ============================================================

// ── SEED DEFAULT LOOKUP DATA ──────────────────────────────────
(function seedDefaults() {
  if (!DB.get('application_statuses').length) {
    DB.set('application_statuses', [
      { id:1, name:'Pending',             color:'#92400e', bg:'#fef3c7', is_terminal:false },
      { id:2, name:'Under Review',        color:'#1e40af', bg:'#dbeafe', is_terminal:false },
      { id:3, name:'Interview Scheduled', color:'#5b21b6', bg:'#ede9fe', is_terminal:false },
      { id:4, name:'Admitted',            color:'#065f46', bg:'#d1fae5', is_terminal:true  },
      { id:5, name:'Rejected',            color:'#991b1b', bg:'#fee2e2', is_terminal:true  },
      { id:6, name:'Waitlisted',          color:'#9a3412', bg:'#ffedd5', is_terminal:false },
    ]);
  }
  if (!DB.get('inquiry_sources').length) {
    DB.set('inquiry_sources', [
      { id:1, name:'Walk-in',   is_active:true },
      { id:2, name:'Website',   is_active:true },
      { id:3, name:'Facebook',  is_active:true },
      { id:4, name:'Referral',  is_active:true },
      { id:5, name:'Phone',     is_active:true },
      { id:6, name:'WhatsApp',  is_active:true },
    ]);
  }
  if (!DB.get('programs').length) {
    DB.set('programs', [
      { id:1, name:'Bachelor of Computer Science', code:'BCS',     level:'bachelors', duration_months:48, is_active:true },
      { id:2, name:'English Language Course',      code:'CSL-ENG', level:'certificate', duration_months:6, is_active:true },
      { id:3, name:'MBA',                          code:'MBA',     level:'masters',   duration_months:24, is_active:true },
      { id:4, name:'IELTS Preparation',            code:'IELTS',   level:'certificate', duration_months:3, is_active:true },
    ]);
  }
  if (!DB.get('sessions').length) {
    DB.set('sessions', [
      { id:1, name:'Spring 2025', start_date:'2025-02-01', end_date:'2025-06-30', is_active:true  },
      { id:2, name:'Fall 2025',   start_date:'2025-09-01', end_date:'2026-01-31', is_active:false },
    ]);
  }
})();

// ── HELPERS ───────────────────────────────────────────────────
function getStatusBadge(statusName) {
  const statuses = DB.get('application_statuses');
  const s = statuses.find(x => x.name === statusName);
  if (!s) return `<span class="badge-custom pending">${statusName || 'Pending'}</span>`;
  return `<span class="badge-custom" style="background:${s.bg};color:${s.color}">${s.name}</span>`;
}

function programOptions(selectedId) {
  return DB.get('programs').filter(p => p.is_active)
    .map(p => `<option value="${p.id}" ${p.id == selectedId ? 'selected' : ''}>${p.name} (${p.code})</option>`).join('');
}
function sessionOptions(selectedId) {
  return DB.get('sessions')
    .map(s => `<option value="${s.id}" ${s.id == selectedId ? 'selected' : ''}>${s.name}</option>`).join('');
}
function statusOptions(selectedName) {
  return DB.get('application_statuses')
    .map(s => `<option value="${s.name}" ${s.name === selectedName ? 'selected' : ''}>${s.name}</option>`).join('');
}
function sourceOptions(selectedId) {
  return DB.get('inquiry_sources').filter(s => s.is_active)
    .map(s => `<option value="${s.id}" ${s.id == selectedId ? 'selected' : ''}>${s.name}</option>`).join('');
}
function getProgramName(id) {
  const p = DB.get('programs').find(x => x.id == id);
  return p ? `${p.name} <span class="mono" style="color:var(--text-muted)">(${p.code})</span>` : '—';
}
function getSessionName(id) {
  const s = DB.get('sessions').find(x => x.id == id);
  return s ? s.name : '—';
}
function getSourceName(id) {
  const s = DB.get('inquiry_sources').find(x => x.id == id);
  return s ? s.name : '—';
}
function fmtDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-PK', { day:'2-digit', month:'short', year:'numeric' });
}
function fmtDateTime(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('en-PK', { day:'2-digit', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' });
}

// ── PAGINATION HELPER ─────────────────────────────────────────
function buildPagination(total, page, perPage, onPageChange) {
  const totalPages = Math.ceil(total / perPage);
  if (totalPages <= 1) return '';
  let html = '<div class="pagination-custom">';
  html += `<button class="page-btn" onclick="${onPageChange}(${page-1})" ${page===1?'disabled':''}>
    <i class="bi bi-chevron-left"></i></button>`;
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || (i >= page-2 && i <= page+2)) {
      html += `<button class="page-btn ${i===page?'active':''}" onclick="${onPageChange}(${i})">${i}</button>`;
    } else if (i === page-3 || i === page+3) {
      html += `<span style="padding:0 4px;color:var(--text-muted)">…</span>`;
    }
  }
  html += `<button class="page-btn" onclick="${onPageChange}(${page+1})" ${page===totalPages?'disabled':''}>
    <i class="bi bi-chevron-right"></i></button>`;
  html += `<span style="font-size:12px;color:var(--text-muted);margin-left:8px">
    ${Math.min((page-1)*perPage+1,total)}–${Math.min(page*perPage,total)} of ${total}</span>`;
  html += '</div>';
  return html;
}


// ══════════════════════════════════════════════════════════════
//  1. APPLICATIONS MODULE
// ══════════════════════════════════════════════════════════════
let appState = { search:'', status:'', program:'', session:'', page:1, perPage:10 };

window.init_applications = function () {
  document.getElementById('applications-root').innerHTML = `
    <!-- Toolbar -->
    <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
      <div>
        <h5 style="font-weight:800;margin:0">Applications</h5>
        <div style="font-size:12px;color:var(--text-muted)">Manage admission applications & status workflow</div>
      </div>
      <div class="d-flex gap-2">
        <button class="btn-outline-custom" onclick="exportApplicationsCSV()">
          <i class="bi bi-download"></i> Export CSV
        </button>
        <button class="btn-primary-custom" id="btn-new-application" onclick="openApplicationForm()">
          <i class="bi bi-plus-lg"></i> New Application
        </button>
      </div>
    </div>

    <!-- Stat pills -->
    <div class="d-flex gap-2 flex-wrap mb-3" id="app-stat-pills"></div>

    <!-- Filters -->
    <div class="card mb-3">
      <div class="card-body-custom">
        <div class="row g-2 align-items-end">
          <div class="col-sm-4 col-lg-3">
            <label class="form-label-custom">Search</label>
            <div class="search-wrap">
              <i class="bi bi-search"></i>
              <input type="text" class="form-control-custom" id="app-search"
                placeholder="Name, CNIC, email…" oninput="appFilterChange()">
            </div>
          </div>
          <div class="col-sm-4 col-lg-2">
            <label class="form-label-custom">Status</label>
            <select class="form-select-custom" id="app-filter-status" onchange="appFilterChange()">
              <option value="">All Statuses</option>
              ${DB.get('application_statuses').map(s=>`<option value="${s.name}">${s.name}</option>`).join('')}
            </select>
          </div>
          <div class="col-sm-4 col-lg-3">
            <label class="form-label-custom">Program</label>
            <select class="form-select-custom" id="app-filter-program" onchange="appFilterChange()">
              <option value="">All Programs</option>
              ${DB.get('programs').map(p=>`<option value="${p.id}">${p.name}</option>`).join('')}
            </select>
          </div>
          <div class="col-sm-4 col-lg-2">
            <label class="form-label-custom">Session</label>
            <select class="form-select-custom" id="app-filter-session" onchange="appFilterChange()">
              <option value="">All Sessions</option>
              ${DB.get('sessions').map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}
            </select>
          </div>
          <div class="col-sm-4 col-lg-2">
            <label class="form-label-custom">Source</label>
            <select class="form-select-custom" id="app-filter-source" onchange="appFilterChange()">
              <option value="">All Sources</option>
              ${DB.get('inquiry_sources').map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}
            </select>
          </div>
          <div class="col-auto">
            <button class="btn-outline-custom" onclick="clearAppFilters()">
              <i class="bi bi-x-circle"></i> Clear
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- Table card -->
    <div class="card">
      <div class="card-header-custom">
        <i class="bi bi-file-earmark-person" style="color:var(--primary);font-size:17px"></i>
        <span class="card-title">Application List</span>
        <span id="app-count-label" style="font-size:12px;color:var(--text-muted);margin-left:4px"></span>
        <div class="ms-auto d-flex gap-2">
          <select class="form-select-custom" style="width:auto;font-size:12px" id="app-per-page" onchange="appState.perPage=+this.value;appState.page=1;renderApplicationsTable()">
            <option value="10">10 / page</option>
            <option value="25">25 / page</option>
            <option value="50">50 / page</option>
          </select>
        </div>
      </div>
      <div style="overflow-x:auto">
        <table class="table-custom">
          <thead>
            <tr>
              <th>#</th>
              <th>Applicant</th>
              <th>Program</th>
              <th>Session</th>
              <th>Source</th>
              <th>Status</th>
              <th>Applied</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody id="app-table-body"></tbody>
        </table>
      </div>
      <div class="card-body-custom" id="app-pagination" style="padding-top:12px;border-top:1px solid var(--border)"></div>
    </div>`;

  renderApplicationStatPills();
  renderApplicationsTable();
};

function renderApplicationStatPills() {
  const apps = DB.get('applications');
  const statuses = DB.get('application_statuses');
  const total = apps.length;
  let html = `<span class="filter-pill ${appState.status===''?'active':''}" onclick="setAppStatusFilter('')">
    All <strong>${total}</strong></span>`;
  statuses.forEach(s => {
    const count = apps.filter(a => a.status === s.name).length;
    html += `<span class="filter-pill ${appState.status===s.name?'active':''}"
      onclick="setAppStatusFilter('${s.name}')"
      style="${appState.status===s.name?'':''}">
      ${s.name} <strong>${count}</strong></span>`;
  });
  const el = document.getElementById('app-stat-pills');
  if (el) el.innerHTML = html;
}

function setAppStatusFilter(status) {
  appState.status = status;
  appState.page = 1;
  const sel = document.getElementById('app-filter-status');
  if (sel) sel.value = status;
  renderApplicationStatPills();
  renderApplicationsTable();
}

function appFilterChange() {
  appState.search  = document.getElementById('app-search')?.value || '';
  appState.status  = document.getElementById('app-filter-status')?.value || '';
  appState.program = document.getElementById('app-filter-program')?.value || '';
  appState.session = document.getElementById('app-filter-session')?.value || '';
  appState.source  = document.getElementById('app-filter-source')?.value || '';
  appState.page    = 1;
  renderApplicationStatPills();
  renderApplicationsTable();
}

function clearAppFilters() {
  appState = { search:'', status:'', program:'', session:'', source:'', page:1, perPage: appState.perPage };
  ['app-search','app-filter-status','app-filter-program','app-filter-session','app-filter-source'].forEach(id => {
    const el = document.getElementById(id); if (el) el.value = '';
  });
  renderApplicationStatPills();
  renderApplicationsTable();
}

function renderApplicationsTable() {
  let data = DB.get('applications');

  // Filters
  const q = (appState.search || '').toLowerCase();
  if (q) data = data.filter(a =>
    (a.full_name||'').toLowerCase().includes(q) ||
    (a.email||'').toLowerCase().includes(q) ||
    (a.cnic||'').toLowerCase().includes(q) ||
    (a.phone||'').includes(q)
  );
  if (appState.status)  data = data.filter(a => a.status === appState.status);
  if (appState.program) data = data.filter(a => a.program_id == appState.program);
  if (appState.session) data = data.filter(a => a.session_id == appState.session);
  if (appState.source)  data = data.filter(a => a.source_id == appState.source);

  // Sort newest first
  data = [...data].sort((a,b) => b.id - a.id);

  const total = data.length;
  const label = document.getElementById('app-count-label');
  if (label) label.textContent = `(${total} records)`;

  // Paginate
  const { page, perPage } = appState;
  const sliced = data.slice((page-1)*perPage, page*perPage);

  const tbody = document.getElementById('app-table-body');
  if (!tbody) return;

  tbody.innerHTML = sliced.length ? sliced.map((a, i) => `
    <tr>
      <td class="mono" style="color:var(--text-muted)">#${a.id}</td>
      <td>
        <div style="font-weight:600;font-size:13px">${a.full_name}</div>
        <div style="font-size:11px;color:var(--text-muted)">${a.phone||''} ${a.cnic?'· '+a.cnic:''}</div>
      </td>
      <td>${getProgramName(a.program_id)}</td>
      <td style="white-space:nowrap">${getSessionName(a.session_id)}</td>
      <td><span style="font-size:12px;color:var(--text-muted)">${getSourceName(a.source_id)}</span></td>
      <td>${getStatusBadge(a.status)}</td>
      <td style="font-size:12px;color:var(--text-muted);white-space:nowrap">${fmtDate(a.applied_at)}</td>
      <td>
        <div class="d-flex gap-1">
          <button class="btn-icon view"   title="View Details"    onclick="viewApplication(${a.id})"><i class="bi bi-eye"></i></button>
          <button class="btn-icon edit"   title="Edit"            onclick="openApplicationForm(${a.id})"><i class="bi bi-pencil"></i></button>
          <button class="btn-icon"        title="Change Status"   onclick="openStatusChange(${a.id})"
            style="background:#fef3c7;color:#92400e"><i class="bi bi-arrow-repeat"></i></button>
          <button class="btn-icon"        title="Schedule Interview" onclick="openInterviewForm(${a.id})"
            style="background:#ede9fe;color:#5b21b6"><i class="bi bi-camera-video"></i></button>
          <button class="btn-icon delete" title="Delete"          onclick="deleteApplication(${a.id})"><i class="bi bi-trash3"></i></button>
        </div>
      </td>
    </tr>`).join('')
  : `<tr><td colspan="8"><div class="empty-state"><i class="bi bi-inbox"></i><p>No applications match your filters</p></div></td></tr>`;

  const pag = document.getElementById('app-pagination');
  if (pag) pag.innerHTML = buildPagination(total, page, perPage, 'goAppPage');
}

window.goAppPage = function(p) {
  const total = (() => {
    let data = DB.get('applications');
    const q = (appState.search||'').toLowerCase();
    if (q) data = data.filter(a => (a.full_name||'').toLowerCase().includes(q)||(a.email||'').toLowerCase().includes(q)||(a.cnic||'').includes(q));
    if (appState.status)  data = data.filter(a => a.status === appState.status);
    if (appState.program) data = data.filter(a => a.program_id == appState.program);
    if (appState.session) data = data.filter(a => a.session_id == appState.session);
    return data.length;
  })();
  const max = Math.ceil(total / appState.perPage);
  appState.page = Math.max(1, Math.min(p, max));
  renderApplicationsTable();
};

// ── APPLICATION FORM ──────────────────────────────────────────
window.openApplicationForm = function(id) {
  const apps = DB.get('applications');
  const a = id ? apps.find(x => x.id === id) : null;
  const title = a ? `Edit Application #${id}` : 'New Application';

  const body = `
    <div class="row g-3">
      <div class="col-md-6">
        <label class="form-label-custom">Full Name *</label>
        <input type="text" class="form-control-custom" id="af-name" value="${a?.full_name||''}" placeholder="Applicant full name">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Father's Name</label>
        <input type="text" class="form-control-custom" id="af-father" value="${a?.father_name||''}" placeholder="Father's name">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">CNIC / Passport</label>
        <input type="text" class="form-control-custom" id="af-cnic" value="${a?.cnic||''}" placeholder="35202-1234567-1">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Phone *</label>
        <input type="text" class="form-control-custom" id="af-phone" value="${a?.phone||''}" placeholder="03XX-XXXXXXX">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Email</label>
        <input type="email" class="form-control-custom" id="af-email" value="${a?.email||''}" placeholder="email@example.com">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Date of Birth</label>
        <input type="date" class="form-control-custom" id="af-dob" value="${a?.dob||''}">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Gender</label>
        <select class="form-select-custom" id="af-gender">
          <option value="">Select…</option>
          <option value="male"   ${a?.gender==='male'  ?'selected':''}>Male</option>
          <option value="female" ${a?.gender==='female'?'selected':''}>Female</option>
          <option value="other"  ${a?.gender==='other' ?'selected':''}>Other</option>
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">City</label>
        <input type="text" class="form-control-custom" id="af-city" value="${a?.city||''}" placeholder="City">
      </div>
      <div class="col-12">
        <label class="form-label-custom">Address</label>
        <textarea class="form-control-custom" id="af-address" rows="2" placeholder="Full address">${a?.address||''}</textarea>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Program *</label>
        <select class="form-select-custom" id="af-program">
          <option value="">Select Program…</option>
          ${programOptions(a?.program_id)}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Session *</label>
        <select class="form-select-custom" id="af-session">
          <option value="">Select Session…</option>
          ${sessionOptions(a?.session_id)}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Inquiry Source</label>
        <select class="form-select-custom" id="af-source">
          <option value="">Select Source…</option>
          ${sourceOptions(a?.source_id)}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Status</label>
        <select class="form-select-custom" id="af-status">
          ${statusOptions(a?.status || 'Pending')}
        </select>
      </div>
      <div class="col-12">
        <label class="form-label-custom">Remarks</label>
        <textarea class="form-control-custom" id="af-remarks" rows="2" placeholder="Any additional notes…">${a?.remarks||''}</textarea>
      </div>
    </div>`;

  openModal(title, body, (modal) => {
    const name    = document.getElementById('af-name').value.trim();
    const phone   = document.getElementById('af-phone').value.trim();
    const program = document.getElementById('af-program').value;
    const session = document.getElementById('af-session').value;
    if (!name)    { showToast('Full name is required', 'danger'); return false; }
    if (!phone)   { showToast('Phone is required', 'danger'); return false; }
    if (!program) { showToast('Please select a program', 'danger'); return false; }
    if (!session) { showToast('Please select a session', 'danger'); return false; }

    const apps = DB.get('applications');
    const record = {
      id:          a?.id || DB.nextId('applications'),
      full_name:   name,
      father_name: document.getElementById('af-father').value.trim(),
      cnic:        document.getElementById('af-cnic').value.trim(),
      phone,
      email:       document.getElementById('af-email').value.trim(),
      dob:         document.getElementById('af-dob').value,
      gender:      document.getElementById('af-gender').value,
      city:        document.getElementById('af-city').value.trim(),
      address:     document.getElementById('af-address').value.trim(),
      program_id:  parseInt(program),
      session_id:  parseInt(session),
      source_id:   document.getElementById('af-source').value ? parseInt(document.getElementById('af-source').value) : null,
      status:      document.getElementById('af-status').value,
      remarks:     document.getElementById('af-remarks').value.trim(),
      applied_at:  a?.applied_at || new Date().toISOString(),
      updated_at:  new Date().toISOString(),
    };

    if (a) {
      const idx = apps.findIndex(x => x.id === id);
      apps[idx] = record;
      showToast('Application updated successfully', 'success');
    } else {
      apps.push(record);
      showToast('Application added successfully', 'success');
      logActivity(`New application: ${name}`, 'file-earmark-person', '#dbeafe', '#1d4ed8');
    }
    DB.set('applications', apps);
    renderApplicationsTable();
    renderApplicationStatPills();
    return true;
  });
};

// ── STATUS CHANGE MODAL ───────────────────────────────────────
window.openStatusChange = function(id) {
  const apps = DB.get('applications');
  const a = apps.find(x => x.id === id);
  if (!a) return;
  const statuses = DB.get('application_statuses');

  const body = `
    <div style="margin-bottom:16px">
      <strong style="font-size:15px">${a.full_name}</strong><br>
      <span style="font-size:12px;color:var(--text-muted)">Current status: ${getStatusBadge(a.status)}</span>
    </div>
    <label class="form-label-custom">Change Status To</label>
    <div class="d-flex flex-wrap gap-2 mb-3">
      ${statuses.map(s => `
        <label style="cursor:pointer">
          <input type="radio" name="new-status" value="${s.name}" ${s.name===a.status?'checked':''} style="display:none">
          <span class="filter-pill ${s.name===a.status?'active':''}"
            style="background:${s.bg};color:${s.color};border-color:${s.bg}"
            onclick="this.parentElement.querySelector('input').checked=true"
            >${s.name}</span>
        </label>`).join('')}
    </div>
    <label class="form-label-custom">Note / Reason</label>
    <textarea class="form-control-custom" id="status-note" rows="3" placeholder="Optional note about this status change…"></textarea>`;

  openModal(`Change Status — #${id}`, body, () => {
    const selected = document.querySelector('input[name="new-status"]:checked')?.value;
    if (!selected) { showToast('Please select a status', 'danger'); return false; }

    const idx = apps.findIndex(x => x.id === id);
    const oldStatus = apps[idx].status;
    apps[idx].status = selected;
    apps[idx].updated_at = new Date().toISOString();
    DB.set('applications', apps);

    // Log status change
    const logs = DB.get('status_logs');
    logs.push({
      id: DB.nextId('status_logs'), application_id: id,
      old_status: oldStatus, new_status: selected,
      note: document.getElementById('status-note')?.value || '',
      changed_at: new Date().toISOString()
    });
    DB.set('status_logs', logs);

    // Auto-admit → create student
    if (selected === 'Admitted') {
      const existing = DB.get('students').find(s => s.application_id === id);
      if (!existing) createStudentFromApplication(apps[idx]);
    }

    showToast(`Status changed to "${selected}"`, 'success');
    logActivity(`Status: ${a.full_name} → ${selected}`, 'arrow-repeat', '#fef3c7', '#92400e');
    renderApplicationsTable();
    renderApplicationStatPills();
    return true;
  });
};

// ── VIEW APPLICATION ──────────────────────────────────────────
window.viewApplication = function(id) {
  const a = DB.get('applications').find(x => x.id === id);
  if (!a) return;
  const logs = DB.get('status_logs').filter(l => l.application_id === id);
  const followups = DB.get('followups').filter(f => f.application_id === id);
  const interview = DB.get('interview_schedules').find(i => i.application_id === id);

  const body = `
    <div class="row g-3">
      <div class="col-md-6">
        <div style="background:var(--body-bg);border-radius:10px;padding:16px">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:var(--text-muted);margin-bottom:12px">Personal Info</div>
          ${infoRow('Full Name', a.full_name)}
          ${infoRow('Father Name', a.father_name)}
          ${infoRow('CNIC', a.cnic, 'mono')}
          ${infoRow('Phone', a.phone)}
          ${infoRow('Email', a.email)}
          ${infoRow('DOB', fmtDate(a.dob))}
          ${infoRow('Gender', a.gender)}
          ${infoRow('City', a.city)}
          ${infoRow('Address', a.address)}
        </div>
      </div>
      <div class="col-md-6">
        <div style="background:var(--body-bg);border-radius:10px;padding:16px;margin-bottom:12px">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:var(--text-muted);margin-bottom:12px">Admission Info</div>
          ${infoRow('Program', getProgramName(a.program_id))}
          ${infoRow('Session', getSessionName(a.session_id))}
          ${infoRow('Source', getSourceName(a.source_id))}
          ${infoRow('Status', getStatusBadge(a.status))}
          ${infoRow('Applied', fmtDate(a.applied_at))}
          ${infoRow('Remarks', a.remarks)}
        </div>
        ${interview ? `
        <div style="background:#ede9fe;border-radius:10px;padding:14px">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:#5b21b6;margin-bottom:8px">Interview Scheduled</div>
          ${infoRow('Date/Time', fmtDateTime(interview.scheduled_at))}
          ${infoRow('Venue', interview.venue)}
          ${infoRow('Mode', interview.mode)}
          ${infoRow('Outcome', interview.outcome)}
        </div>` : ''}
      </div>
      <div class="col-12">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:var(--text-muted);margin-bottom:10px">Status History</div>
        ${logs.length ? logs.map(l => `
          <div style="display:flex;gap:10px;align-items:flex-start;padding:8px 0;border-bottom:1px solid var(--border)">
            <div style="width:8px;height:8px;border-radius:50%;background:var(--primary);margin-top:6px;flex-shrink:0"></div>
            <div>
              <span style="font-size:13px;font-weight:600">${l.old_status||'—'} → ${l.new_status}</span>
              <span style="font-size:11px;color:var(--text-muted);margin-left:10px">${fmtDateTime(l.changed_at)}</span>
              ${l.note ? `<div style="font-size:12px;color:var(--text-muted);margin-top:2px">${l.note}</div>` : ''}
            </div>
          </div>`).join('') : '<div style="font-size:13px;color:var(--text-muted)">No status changes yet.</div>'}
      </div>
    </div>`;

  document.getElementById('sharedModalTitle').textContent = `Application #${id} — ${a.full_name}`;
  document.getElementById('sharedModalBody').innerHTML = body;
  document.getElementById('sharedModalFooter').innerHTML = `
    <button class="btn-outline-custom" data-bs-dismiss="modal">Close</button>
    <button class="btn-primary-custom" onclick="openApplicationForm(${id});bootstrap.Modal.getInstance(document.getElementById('sharedModal')).hide()">
      <i class="bi bi-pencil"></i> Edit
    </button>`;
  new bootstrap.Modal(document.getElementById('sharedModal')).show();
};

function infoRow(label, value, cls='') {
  if (!value) return '';
  return `<div style="display:flex;gap:8px;margin-bottom:7px;font-size:13px">
    <span style="color:var(--text-muted);min-width:100px;flex-shrink:0;font-size:12px">${label}</span>
    <span class="${cls}" style="font-weight:500;flex:1">${value}</span>
  </div>`;
}

// ── DELETE APPLICATION ────────────────────────────────────────
window.deleteApplication = function(id) {
  const a = DB.get('applications').find(x => x.id === id);
  confirmDelete(`Delete application for "${a?.full_name}"? This cannot be undone.`, () => {
    const apps = DB.get('applications').filter(x => x.id !== id);
    DB.set('applications', apps);
    showToast('Application deleted', 'danger');
    logActivity(`Deleted application #${id}`, 'trash3', '#fee2e2', '#991b1b');
    renderApplicationsTable();
    renderApplicationStatPills();
  });
};

// ── EXPORT CSV ────────────────────────────────────────────────
window.exportApplicationsCSV = function() {
  const data = DB.get('applications');
  if (!data.length) { showToast('No data to export', 'warning'); return; }
  const headers = ['ID','Name','Father Name','CNIC','Phone','Email','Program','Session','Source','Status','Applied At'];
  const rows = data.map(a => [
    a.id, a.full_name, a.father_name, a.cnic, a.phone, a.email,
    DB.get('programs').find(p=>p.id==a.program_id)?.code||'',
    DB.get('sessions').find(s=>s.id==a.session_id)?.name||'',
    DB.get('inquiry_sources').find(s=>s.id==a.source_id)?.name||'',
    a.status, a.applied_at
  ].map(v=>`"${v||''}"`).join(','));
  const csv = [headers.join(','), ...rows].join('\n');
  const a = document.createElement('a');
  a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  a.download = `applications_${new Date().toISOString().slice(0,10)}.csv`;
  a.click();
  showToast('CSV exported', 'success');
};


// ══════════════════════════════════════════════════════════════
//  2. INQUIRIES / FOLLOWUPS MODULE
// ══════════════════════════════════════════════════════════════
let fupState = { search:'', channel:'', done:'', page:1, perPage:10 };

window.init_inquiries = function() {
  document.getElementById('inquiries-root').innerHTML = `
    <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
      <div>
        <h5 style="font-weight:800;margin:0">Inquiries & Follow-ups</h5>
        <div style="font-size:12px;color:var(--text-muted)">Track query follow-ups per application</div>
      </div>
      <button class="btn-primary-custom" onclick="openFollowupForm()">
        <i class="bi bi-plus-lg"></i> New Follow-up
      </button>
    </div>

    <!-- Filters -->
    <div class="card mb-3">
      <div class="card-body-custom">
        <div class="row g-2 align-items-end">
          <div class="col-sm-4">
            <label class="form-label-custom">Search</label>
            <div class="search-wrap">
              <i class="bi bi-search"></i>
              <input type="text" class="form-control-custom" id="fup-search" placeholder="Name or message…" oninput="fupFilterChange()">
            </div>
          </div>
          <div class="col-sm-3">
            <label class="form-label-custom">Channel</label>
            <select class="form-select-custom" id="fup-channel" onchange="fupFilterChange()">
              <option value="">All Channels</option>
              <option>call</option><option>email</option><option>whatsapp</option>
              <option>sms</option><option>visit</option>
            </select>
          </div>
          <div class="col-sm-3">
            <label class="form-label-custom">Status</label>
            <select class="form-select-custom" id="fup-done" onchange="fupFilterChange()">
              <option value="">All</option>
              <option value="0">Pending</option>
              <option value="1">Done</option>
            </select>
          </div>
          <div class="col-auto">
            <button class="btn-outline-custom" onclick="clearFupFilters()"><i class="bi bi-x-circle"></i> Clear</button>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header-custom">
        <i class="bi bi-chat-dots" style="color:var(--accent);font-size:17px"></i>
        <span class="card-title">Follow-up Log</span>
        <span id="fup-count" style="font-size:12px;color:var(--text-muted);margin-left:4px"></span>
      </div>
      <div style="overflow-x:auto">
        <table class="table-custom">
          <thead>
            <tr><th>#</th><th>Applicant</th><th>Channel</th><th>Message</th><th>Scheduled</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody id="fup-table-body"></tbody>
        </table>
      </div>
      <div class="card-body-custom" id="fup-pagination" style="padding-top:12px;border-top:1px solid var(--border)"></div>
    </div>`;
  renderFollowupsTable();
};

function fupFilterChange() {
  fupState.search  = document.getElementById('fup-search')?.value || '';
  fupState.channel = document.getElementById('fup-channel')?.value || '';
  fupState.done    = document.getElementById('fup-done')?.value ?? '';
  fupState.page    = 1;
  renderFollowupsTable();
}
function clearFupFilters() {
  fupState = { search:'', channel:'', done:'', page:1, perPage:10 };
  ['fup-search','fup-channel','fup-done'].forEach(id => { const e=document.getElementById(id); if(e)e.value=''; });
  renderFollowupsTable();
}

function renderFollowupsTable() {
  let data = DB.get('followups');
  const apps = DB.get('applications');

  const q = (fupState.search||'').toLowerCase();
  if (q) data = data.filter(f => {
    const a = apps.find(x => x.id === f.application_id);
    return (a?.full_name||'').toLowerCase().includes(q) || (f.message||'').toLowerCase().includes(q);
  });
  if (fupState.channel) data = data.filter(f => f.channel === fupState.channel);
  if (fupState.done !== '') data = data.filter(f => String(f.is_done ? 1 : 0) === fupState.done);
  data = [...data].sort((a,b) => b.id - a.id);

  const total = data.length;
  const el = document.getElementById('fup-count'); if (el) el.textContent = `(${total})`;

  const { page, perPage } = fupState;
  const sliced = data.slice((page-1)*perPage, page*perPage);
  const channelIcons = { call:'telephone', email:'envelope', whatsapp:'whatsapp', sms:'chat-text', visit:'geo-alt' };

  const tbody = document.getElementById('fup-table-body');
  if (!tbody) return;
  tbody.innerHTML = sliced.length ? sliced.map(f => {
    const a = apps.find(x => x.id === f.application_id);
    return `<tr style="${f.is_done?'opacity:.6':''}">
      <td class="mono" style="color:var(--text-muted)">#${f.id}</td>
      <td>
        <strong style="font-size:13px">${a?.full_name||'Unknown'}</strong><br>
        <span style="font-size:11px;color:var(--text-muted)">App #${f.application_id}</span>
      </td>
      <td>
        <span style="display:inline-flex;align-items:center;gap:5px;font-size:12px;font-weight:600;
          text-transform:capitalize;padding:3px 9px;border-radius:20px;background:var(--primary-light);color:var(--primary)">
          <i class="bi bi-${channelIcons[f.channel]||'chat'}"></i> ${f.channel}
        </span>
      </td>
      <td style="max-width:220px">
        <div style="font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${f.message||''}">${f.message||'—'}</div>
      </td>
      <td style="font-size:12px;color:var(--text-muted);white-space:nowrap">${fmtDateTime(f.followup_at)}</td>
      <td>
        ${f.is_done
          ? '<span class="badge-custom admitted">Done</span>'
          : '<span class="badge-custom pending">Pending</span>'}
      </td>
      <td>
        <div class="d-flex gap-1">
          ${!f.is_done ? `<button class="btn-icon view" title="Mark Done" onclick="markFollowupDone(${f.id})"><i class="bi bi-check2"></i></button>` : ''}
          <button class="btn-icon edit" title="Edit" onclick="openFollowupForm(${f.id})"><i class="bi bi-pencil"></i></button>
          <button class="btn-icon delete" title="Delete" onclick="deleteFollowup(${f.id})"><i class="bi bi-trash3"></i></button>
        </div>
      </td>
    </tr>`;
  }).join('')
  : `<tr><td colspan="7"><div class="empty-state"><i class="bi bi-chat-dots"></i><p>No follow-ups yet</p></div></td></tr>`;

  const pag = document.getElementById('fup-pagination');
  if (pag) pag.innerHTML = buildPagination(total, page, perPage, 'goFupPage');
}

window.goFupPage = function(p) { fupState.page = p; renderFollowupsTable(); };

window.openFollowupForm = function(id) {
  const followups = DB.get('followups');
  const f = id ? followups.find(x => x.id === id) : null;
  const apps = DB.get('applications');

  const body = `
    <div class="row g-3">
      <div class="col-md-6">
        <label class="form-label-custom">Application *</label>
        <select class="form-select-custom" id="ff-app">
          <option value="">Select application…</option>
          ${apps.map(a => `<option value="${a.id}" ${a.id==f?.application_id?'selected':''}>#${a.id} — ${a.full_name}</option>`).join('')}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Channel *</label>
        <select class="form-select-custom" id="ff-channel">
          ${['call','email','whatsapp','sms','visit'].map(c=>
            `<option value="${c}" ${c===f?.channel?'selected':''}>${c.charAt(0).toUpperCase()+c.slice(1)}</option>`
          ).join('')}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Scheduled Date & Time</label>
        <input type="datetime-local" class="form-control-custom" id="ff-date"
          value="${f?.followup_at ? new Date(f.followup_at).toISOString().slice(0,16) : ''}">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Status</label>
        <select class="form-select-custom" id="ff-done">
          <option value="0" ${!f?.is_done?'selected':''}>Pending</option>
          <option value="1" ${f?.is_done?'selected':''}>Done</option>
        </select>
      </div>
      <div class="col-12">
        <label class="form-label-custom">Message / Notes *</label>
        <textarea class="form-control-custom" id="ff-msg" rows="3" placeholder="Follow-up notes…">${f?.message||''}</textarea>
      </div>
    </div>`;

  openModal(f ? `Edit Follow-up #${id}` : 'New Follow-up', body, () => {
    const app = document.getElementById('ff-app').value;
    const msg = document.getElementById('ff-msg').value.trim();
    if (!app) { showToast('Please select an application', 'danger'); return false; }
    if (!msg) { showToast('Message is required', 'danger'); return false; }

    const record = {
      id:             f?.id || DB.nextId('followups'),
      application_id: parseInt(app),
      channel:        document.getElementById('ff-channel').value,
      message:        msg,
      followup_at:    document.getElementById('ff-date').value ? new Date(document.getElementById('ff-date').value).toISOString() : null,
      is_done:        document.getElementById('ff-done').value === '1',
      created_at:     f?.created_at || new Date().toISOString(),
    };
    if (f) {
      const idx = followups.findIndex(x => x.id === id);
      followups[idx] = record;
    } else {
      followups.push(record);
      logActivity(`Follow-up added for App #${app}`, 'chat-dots', '#ffedd5', '#9a3412');
    }
    DB.set('followups', followups);
    showToast(f ? 'Follow-up updated' : 'Follow-up added', 'success');
    renderFollowupsTable();
    return true;
  });
};

window.markFollowupDone = function(id) {
  const followups = DB.get('followups');
  const idx = followups.findIndex(x => x.id === id);
  if (idx === -1) return;
  followups[idx].is_done = true;
  DB.set('followups', followups);
  showToast('Marked as done', 'success');
  renderFollowupsTable();
};

window.deleteFollowup = function(id) {
  confirmDelete('Delete this follow-up?', () => {
    DB.set('followups', DB.get('followups').filter(x => x.id !== id));
    showToast('Follow-up deleted', 'danger');
    renderFollowupsTable();
  });
};


// ══════════════════════════════════════════════════════════════
//  3. INTERVIEW SCHEDULES
// ══════════════════════════════════════════════════════════════
let ivState = { search:'', outcome:'', page:1, perPage:10 };

window.init_interviews = function() {
  document.getElementById('interviews-root').innerHTML = `
    <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
      <div>
        <h5 style="font-weight:800;margin:0">Interview Schedules</h5>
        <div style="font-size:12px;color:var(--text-muted)">Schedule and manage applicant interviews</div>
      </div>
      <button class="btn-primary-custom" onclick="openInterviewForm()">
        <i class="bi bi-plus-lg"></i> Schedule Interview
      </button>
    </div>

    <div class="card mb-3">
      <div class="card-body-custom">
        <div class="row g-2 align-items-end">
          <div class="col-sm-4">
            <label class="form-label-custom">Search</label>
            <div class="search-wrap"><i class="bi bi-search"></i>
              <input type="text" class="form-control-custom" id="iv-search" placeholder="Applicant name…" oninput="ivFilterChange()">
            </div>
          </div>
          <div class="col-sm-3">
            <label class="form-label-custom">Outcome</label>
            <select class="form-select-custom" id="iv-outcome" onchange="ivFilterChange()">
              <option value="">All</option>
              <option value="pending">Pending</option>
              <option value="pass">Pass</option>
              <option value="fail">Fail</option>
            </select>
          </div>
          <div class="col-auto">
            <button class="btn-outline-custom" onclick="clearIvFilters()"><i class="bi bi-x-circle"></i> Clear</button>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header-custom">
        <i class="bi bi-camera-video" style="color:#5b21b6;font-size:17px"></i>
        <span class="card-title">Interview List</span>
        <span id="iv-count" style="font-size:12px;color:var(--text-muted);margin-left:4px"></span>
      </div>
      <div style="overflow-x:auto">
        <table class="table-custom">
          <thead>
            <tr><th>#</th><th>Applicant</th><th>Scheduled</th><th>Venue</th><th>Mode</th><th>Score</th><th>Outcome</th><th>Actions</th></tr>
          </thead>
          <tbody id="iv-table-body"></tbody>
        </table>
      </div>
      <div class="card-body-custom" id="iv-pagination" style="padding-top:12px;border-top:1px solid var(--border)"></div>
    </div>`;
  renderInterviewsTable();
};

function ivFilterChange() {
  ivState.search  = document.getElementById('iv-search')?.value || '';
  ivState.outcome = document.getElementById('iv-outcome')?.value || '';
  ivState.page    = 1;
  renderInterviewsTable();
}
function clearIvFilters() {
  ivState = { search:'', outcome:'', page:1, perPage:10 };
  ['iv-search','iv-outcome'].forEach(id => { const e=document.getElementById(id); if(e)e.value=''; });
  renderInterviewsTable();
}

function renderInterviewsTable() {
  const apps = DB.get('applications');
  let data = DB.get('interview_schedules');
  const q = (ivState.search||'').toLowerCase();
  if (q) data = data.filter(i => {
    const a = apps.find(x => x.id === i.application_id);
    return (a?.full_name||'').toLowerCase().includes(q);
  });
  if (ivState.outcome) data = data.filter(i => i.outcome === ivState.outcome);
  data = [...data].sort((a,b) => new Date(b.scheduled_at) - new Date(a.scheduled_at));

  const total = data.length;
  const el = document.getElementById('iv-count'); if (el) el.textContent = `(${total})`;

  const { page, perPage } = ivState;
  const sliced = data.slice((page-1)*perPage, page*perPage);
  const modeColors = { in_person:'#d1fae5;color:#065f46', online:'#dbeafe;color:#1e40af', phone:'#ffedd5;color:#9a3412' };
  const outcomeColors = { pending:'pending', pass:'admitted', fail:'rejected' };

  const tbody = document.getElementById('iv-table-body');
  if (!tbody) return;
  tbody.innerHTML = sliced.length ? sliced.map(i => {
    const a = apps.find(x => x.id === i.application_id);
    return `<tr>
      <td class="mono" style="color:var(--text-muted)">#${i.id}</td>
      <td><strong>${a?.full_name||'Unknown'}</strong><br>
        <span style="font-size:11px;color:var(--text-muted)">App #${i.application_id}</span></td>
      <td style="font-size:12px;white-space:nowrap">${fmtDateTime(i.scheduled_at)}</td>
      <td style="font-size:13px">${i.venue||'—'}</td>
      <td><span class="badge-custom" style="background:${(modeColors[i.mode]||'#f1f5f9;color:#64748b').split(';color:')[0].split('background:').pop()};color:${(modeColors[i.mode]||'#64748b').split('color:').pop()};font-size:11px">${i.mode?.replace('_',' ')||'—'}</span></td>
      <td style="font-weight:700;font-size:14px">${i.score!=null?i.score+'/100':'—'}</td>
      <td><span class="badge-custom ${outcomeColors[i.outcome]||'pending'}">${i.outcome||'pending'}</span></td>
      <td>
        <div class="d-flex gap-1">
          <button class="btn-icon edit" onclick="openInterviewForm(${i.id}, ${i.application_id})"><i class="bi bi-pencil"></i></button>
          <button class="btn-icon delete" onclick="deleteInterview(${i.id})"><i class="bi bi-trash3"></i></button>
        </div>
      </td>
    </tr>`;
  }).join('')
  : `<tr><td colspan="8"><div class="empty-state"><i class="bi bi-camera-video"></i><p>No interviews scheduled</p></div></td></tr>`;

  const pag = document.getElementById('iv-pagination');
  if (pag) pag.innerHTML = buildPagination(total, page, perPage, 'goIvPage');
}

window.goIvPage = function(p) { ivState.page = p; renderInterviewsTable(); };

window.openInterviewForm = function(id, preAppId) {
  const interviews = DB.get('interview_schedules');
  const iv = id ? interviews.find(x => x.id === id) : null;
  const apps = DB.get('applications');
  const appId = preAppId || iv?.application_id;

  const body = `
    <div class="row g-3">
      <div class="col-md-12">
        <label class="form-label-custom">Application *</label>
        <select class="form-select-custom" id="ivf-app">
          <option value="">Select application…</option>
          ${apps.map(a => `<option value="${a.id}" ${a.id==appId?'selected':''}>#${a.id} — ${a.full_name} (${a.status})</option>`).join('')}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Date & Time *</label>
        <input type="datetime-local" class="form-control-custom" id="ivf-date"
          value="${iv?.scheduled_at ? new Date(iv.scheduled_at).toISOString().slice(0,16) : ''}">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Mode</label>
        <select class="form-select-custom" id="ivf-mode">
          <option value="in_person" ${iv?.mode==='in_person'?'selected':''}>In Person</option>
          <option value="online"    ${iv?.mode==='online'?'selected':''}>Online</option>
          <option value="phone"     ${iv?.mode==='phone'?'selected':''}>Phone</option>
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Venue / Link</label>
        <input type="text" class="form-control-custom" id="ivf-venue" value="${iv?.venue||''}" placeholder="Room no. or meeting link">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Score (out of 100)</label>
        <input type="number" class="form-control-custom" id="ivf-score" value="${iv?.score!=null?iv.score:''}" min="0" max="100" placeholder="—">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Outcome</label>
        <select class="form-select-custom" id="ivf-outcome">
          <option value="pending" ${iv?.outcome==='pending'||!iv?.outcome?'selected':''}>Pending</option>
          <option value="pass"    ${iv?.outcome==='pass'?'selected':''}>Pass</option>
          <option value="fail"    ${iv?.outcome==='fail'?'selected':''}>Fail</option>
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Interviewer Name</label>
        <input type="text" class="form-control-custom" id="ivf-interviewer" value="${iv?.interviewer_name||''}" placeholder="Name">
      </div>
      <div class="col-12">
        <label class="form-label-custom">Feedback</label>
        <textarea class="form-control-custom" id="ivf-feedback" rows="3" placeholder="Interview feedback notes…">${iv?.feedback||''}</textarea>
      </div>
    </div>`;

  openModal(iv ? `Edit Interview #${id}` : 'Schedule Interview', body, () => {
    const app = document.getElementById('ivf-app').value;
    const date = document.getElementById('ivf-date').value;
    if (!app)  { showToast('Please select an application', 'danger'); return false; }
    if (!date) { showToast('Please select date and time', 'danger'); return false; }

    const record = {
      id:              iv?.id || DB.nextId('interview_schedules'),
      application_id:  parseInt(app),
      scheduled_at:    new Date(date).toISOString(),
      mode:            document.getElementById('ivf-mode').value,
      venue:           document.getElementById('ivf-venue').value.trim(),
      score:           document.getElementById('ivf-score').value !== '' ? parseInt(document.getElementById('ivf-score').value) : null,
      outcome:         document.getElementById('ivf-outcome').value,
      interviewer_name:document.getElementById('ivf-interviewer').value.trim(),
      feedback:        document.getElementById('ivf-feedback').value.trim(),
      created_at:      iv?.created_at || new Date().toISOString(),
    };

    if (iv) {
      const idx = interviews.findIndex(x => x.id === id);
      interviews[idx] = record;
    } else {
      interviews.push(record);
      // Auto-update application status to Interview Scheduled
      const apps2 = DB.get('applications');
      const aIdx = apps2.findIndex(x => x.id === parseInt(app));
      if (aIdx !== -1 && apps2[aIdx].status === 'Pending') {
        apps2[aIdx].status = 'Interview Scheduled';
        DB.set('applications', apps2);
      }
      logActivity(`Interview scheduled for App #${app}`, 'camera-video', '#ede9fe', '#5b21b6');
    }
    DB.set('interview_schedules', interviews);
    showToast(iv ? 'Interview updated' : 'Interview scheduled', 'success');
    renderInterviewsTable();
    return true;
  });
};

window.deleteInterview = function(id) {
  confirmDelete('Delete this interview schedule?', () => {
    DB.set('interview_schedules', DB.get('interview_schedules').filter(x => x.id !== id));
    showToast('Interview deleted', 'danger');
    renderInterviewsTable();
  });
};


// ══════════════════════════════════════════════════════════════
//  4. STUDENTS
// ══════════════════════════════════════════════════════════════
let stuState = { search:'', status:'', program:'', session:'', page:1, perPage:10 };

window.init_students = function() {
  document.getElementById('students-root').innerHTML = `
    <div class="d-flex align-items-center justify-content-between mb-3 flex-wrap gap-2">
      <div>
        <h5 style="font-weight:800;margin:0">Students</h5>
        <div style="font-size:12px;color:var(--text-muted)">Enrolled students registry</div>
      </div>
      <div class="d-flex gap-2">
        <button class="btn-outline-custom" onclick="exportStudentsCSV()">
          <i class="bi bi-download"></i> Export CSV
        </button>
        <button class="btn-primary-custom" onclick="openStudentForm()">
          <i class="bi bi-plus-lg"></i> Add Student
        </button>
      </div>
    </div>

    <!-- Summary pills -->
    <div class="d-flex gap-2 flex-wrap mb-3" id="stu-stat-pills"></div>

    <!-- Filters -->
    <div class="card mb-3">
      <div class="card-body-custom">
        <div class="row g-2 align-items-end">
          <div class="col-sm-4 col-lg-3">
            <label class="form-label-custom">Search</label>
            <div class="search-wrap"><i class="bi bi-search"></i>
              <input type="text" class="form-control-custom" id="stu-search" placeholder="Name, roll no, CNIC…" oninput="stuFilterChange()">
            </div>
          </div>
          <div class="col-sm-4 col-lg-2">
            <label class="form-label-custom">Status</label>
            <select class="form-select-custom" id="stu-status" onchange="stuFilterChange()">
              <option value="">All</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
              <option value="graduated">Graduated</option>
              <option value="withdrawn">Withdrawn</option>
            </select>
          </div>
          <div class="col-sm-4 col-lg-3">
            <label class="form-label-custom">Program</label>
            <select class="form-select-custom" id="stu-program" onchange="stuFilterChange()">
              <option value="">All Programs</option>
              ${DB.get('programs').map(p=>`<option value="${p.id}">${p.name}</option>`).join('')}
            </select>
          </div>
          <div class="col-sm-4 col-lg-2">
            <label class="form-label-custom">Session</label>
            <select class="form-select-custom" id="stu-session" onchange="stuFilterChange()">
              <option value="">All Sessions</option>
              ${DB.get('sessions').map(s=>`<option value="${s.id}">${s.name}</option>`).join('')}
            </select>
          </div>
          <div class="col-auto">
            <button class="btn-outline-custom" onclick="clearStuFilters()"><i class="bi bi-x-circle"></i> Clear</button>
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header-custom">
        <i class="bi bi-mortarboard" style="color:var(--success);font-size:17px"></i>
        <span class="card-title">Student Registry</span>
        <span id="stu-count" style="font-size:12px;color:var(--text-muted);margin-left:4px"></span>
        <div class="ms-auto d-flex gap-2">
          <select class="form-select-custom" style="width:auto;font-size:12px" id="stu-per-page"
            onchange="stuState.perPage=+this.value;stuState.page=1;renderStudentsTable()">
            <option value="10">10 / page</option>
            <option value="25">25 / page</option>
            <option value="50">50 / page</option>
          </select>
        </div>
      </div>
      <div style="overflow-x:auto">
        <table class="table-custom">
          <thead>
            <tr><th>#</th><th>Roll No</th><th>Student</th><th>Program</th><th>Session</th><th>Enrolled</th><th>Status</th><th>Actions</th></tr>
          </thead>
          <tbody id="stu-table-body"></tbody>
        </table>
      </div>
      <div class="card-body-custom" id="stu-pagination" style="padding-top:12px;border-top:1px solid var(--border)"></div>
    </div>`;

  renderStudentStatPills();
  renderStudentsTable();
};

function renderStudentStatPills() {
  const students = DB.get('students');
  const statuses = ['active','suspended','graduated','withdrawn'];
  let html = `<span class="filter-pill ${stuState.status===''?'active':''}" onclick="setStuStatusFilter('')">
    All <strong>${students.length}</strong></span>`;
  statuses.forEach(s => {
    const count = students.filter(x => x.status === s).length;
    html += `<span class="filter-pill ${stuState.status===s?'active':''}"
      onclick="setStuStatusFilter('${s}')">${s.charAt(0).toUpperCase()+s.slice(1)} <strong>${count}</strong></span>`;
  });
  const el = document.getElementById('stu-stat-pills');
  if (el) el.innerHTML = html;
}

function setStuStatusFilter(s) {
  stuState.status = s; stuState.page = 1;
  const sel = document.getElementById('stu-status'); if (sel) sel.value = s;
  renderStudentStatPills();
  renderStudentsTable();
}

function stuFilterChange() {
  stuState.search  = document.getElementById('stu-search')?.value || '';
  stuState.status  = document.getElementById('stu-status')?.value || '';
  stuState.program = document.getElementById('stu-program')?.value || '';
  stuState.session = document.getElementById('stu-session')?.value || '';
  stuState.page    = 1;
  renderStudentStatPills();
  renderStudentsTable();
}
function clearStuFilters() {
  stuState = { search:'', status:'', program:'', session:'', page:1, perPage:stuState.perPage };
  ['stu-search','stu-status','stu-program','stu-session'].forEach(id => { const e=document.getElementById(id); if(e)e.value=''; });
  renderStudentStatPills();
  renderStudentsTable();
}

function renderStudentsTable() {
  const apps = DB.get('applications');
  let data = DB.get('students');
  const q = (stuState.search||'').toLowerCase();
  if (q) data = data.filter(s => {
    const a = apps.find(x => x.id === s.application_id);
    return (a?.full_name||'').toLowerCase().includes(q) ||
           (s.roll_no||'').toLowerCase().includes(q) ||
           (a?.cnic||'').includes(q);
  });
  if (stuState.status)  data = data.filter(s => s.status === stuState.status);
  if (stuState.program) data = data.filter(s => s.program_id == stuState.program);
  if (stuState.session) data = data.filter(s => s.session_id == stuState.session);
  data = [...data].sort((a,b) => b.id - a.id);

  const total = data.length;
  const el = document.getElementById('stu-count'); if (el) el.textContent = `(${total} students)`;
  const { page, perPage } = stuState;
  const sliced = data.slice((page-1)*perPage, page*perPage);
  const statusColors = { active:'admitted', suspended:'rejected', graduated:'review', withdrawn:'inactive' };

  const tbody = document.getElementById('stu-table-body');
  if (!tbody) return;
  tbody.innerHTML = sliced.length ? sliced.map(s => {
    const a = apps.find(x => x.id === s.application_id);
    return `<tr>
      <td class="mono" style="color:var(--text-muted)">#${s.id}</td>
      <td><span class="mono" style="font-weight:700;color:var(--primary)">${s.roll_no}</span></td>
      <td>
        <strong style="font-size:13px">${a?.full_name||'—'}</strong><br>
        <span style="font-size:11px;color:var(--text-muted)">${a?.phone||''} ${a?.cnic?'· '+a.cnic:''}</span>
      </td>
      <td>${getProgramName(s.program_id)}</td>
      <td>${getSessionName(s.session_id)}</td>
      <td style="font-size:12px;color:var(--text-muted)">${fmtDate(s.enrollment_date)}</td>
      <td><span class="badge-custom ${statusColors[s.status]||'pending'}">${s.status}</span></td>
      <td>
        <div class="d-flex gap-1">
          <button class="btn-icon view"   onclick="viewStudent(${s.id})"  title="View"><i class="bi bi-eye"></i></button>
          <button class="btn-icon edit"   onclick="openStudentForm(${s.id})" title="Edit"><i class="bi bi-pencil"></i></button>
          <button class="btn-icon delete" onclick="deleteStudent(${s.id})"   title="Delete"><i class="bi bi-trash3"></i></button>
        </div>
      </td>
    </tr>`;
  }).join('')
  : `<tr><td colspan="8"><div class="empty-state"><i class="bi bi-mortarboard"></i><p>No students found</p></div></td></tr>`;

  const pag = document.getElementById('stu-pagination');
  if (pag) pag.innerHTML = buildPagination(total, page, perPage, 'goStuPage');
}

window.goStuPage = function(p) { stuState.page = p; renderStudentsTable(); };

// Auto-create student from admitted application
function createStudentFromApplication(app) {
  const students = DB.get('students');
  const existing = students.find(s => s.application_id === app.id);
  if (existing) return;
  const prog = DB.get('programs').find(p => p.id === app.program_id);
  const session = DB.get('sessions').find(s => s.id === app.session_id);
  const yearCode = new Date().getFullYear().toString().slice(2);
  const seq = String(DB.nextId('students')).padStart(3,'0');
  const rollNo = `${prog?.code||'STU'}-${yearCode}-${seq}`;
  students.push({
    id: DB.nextId('students'),
    applicant_id: app.id,
    application_id: app.id,
    program_id: app.program_id,
    session_id: app.session_id,
    roll_no: rollNo,
    enrollment_date: new Date().toISOString().slice(0,10),
    status: 'active',
    created_at: new Date().toISOString(),
  });
  DB.set('students', students);
  showToast(`Student enrolled: ${rollNo}`, 'success');
  logActivity(`Enrolled: ${app.full_name} as ${rollNo}`, 'mortarboard', '#d1fae5', '#065f46');
}

window.openStudentForm = function(id) {
  const students = DB.get('students');
  const s = id ? students.find(x => x.id === id) : null;
  const apps = DB.get('applications');
  const admittedApps = apps.filter(a => a.status === 'Admitted');

  const body = `
    <div class="row g-3">
      <div class="col-md-6">
        <label class="form-label-custom">Application / Applicant *</label>
        <select class="form-select-custom" id="sf-app">
          <option value="">Select admitted applicant…</option>
          ${admittedApps.map(a => `<option value="${a.id}" ${a.id==s?.application_id?'selected':''}>#${a.id} — ${a.full_name}</option>`).join('')}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Roll Number *</label>
        <input type="text" class="form-control-custom" id="sf-roll" value="${s?.roll_no||''}" placeholder="e.g. BCS-25-001">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Program *</label>
        <select class="form-select-custom" id="sf-program">
          <option value="">Select…</option>
          ${programOptions(s?.program_id)}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Session *</label>
        <select class="form-select-custom" id="sf-session">
          <option value="">Select…</option>
          ${sessionOptions(s?.session_id)}
        </select>
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Enrollment Date</label>
        <input type="date" class="form-control-custom" id="sf-date"
          value="${s?.enrollment_date || new Date().toISOString().slice(0,10)}">
      </div>
      <div class="col-md-6">
        <label class="form-label-custom">Status</label>
        <select class="form-select-custom" id="sf-status">
          <option value="active"    ${s?.status==='active'?'selected':''}>Active</option>
          <option value="suspended" ${s?.status==='suspended'?'selected':''}>Suspended</option>
          <option value="graduated" ${s?.status==='graduated'?'selected':''}>Graduated</option>
          <option value="withdrawn" ${s?.status==='withdrawn'?'selected':''}>Withdrawn</option>
        </select>
      </div>
    </div>`;

  openModal(s ? `Edit Student #${id}` : 'Add Student', body, () => {
    const appId   = document.getElementById('sf-app').value;
    const roll    = document.getElementById('sf-roll').value.trim();
    const program = document.getElementById('sf-program').value;
    const session = document.getElementById('sf-session').value;
    if (!appId && !s)  { showToast('Please select an applicant', 'danger'); return false; }
    if (!roll)         { showToast('Roll number is required', 'danger'); return false; }
    if (!program)      { showToast('Please select a program', 'danger'); return false; }
    if (!session)      { showToast('Please select a session', 'danger'); return false; }

    const record = {
      id:              s?.id || DB.nextId('students'),
      application_id:  appId ? parseInt(appId) : s.application_id,
      program_id:      parseInt(program),
      session_id:      parseInt(session),
      roll_no:         roll,
      enrollment_date: document.getElementById('sf-date').value,
      status:          document.getElementById('sf-status').value,
      created_at:      s?.created_at || new Date().toISOString(),
    };

    if (s) {
      const idx = students.findIndex(x => x.id === id);
      students[idx] = record;
      showToast('Student updated', 'success');
    } else {
      students.push(record);
      showToast('Student added', 'success');
      logActivity(`Student added: ${roll}`, 'mortarboard', '#d1fae5', '#065f46');
    }
    DB.set('students', students);
    renderStudentsTable();
    renderStudentStatPills();
    return true;
  });
};

window.viewStudent = function(id) {
  const s = DB.get('students').find(x => x.id === id);
  const a = DB.get('applications').find(x => x.id === s?.application_id);
  if (!s) return;
  const challans = DB.get('challans').filter(c => c.student_id === id);
  const totalDue = challans.reduce((sum,c) => sum + parseFloat(c.net_amount||0), 0);
  const totalPaid = DB.get('payments')
    .filter(p => challans.find(c => c.id === p.challan_id))
    .reduce((sum,p) => sum + parseFloat(p.amount_paid||0), 0);

  const body = `
    <div class="row g-3">
      <div class="col-md-6">
        <div style="background:var(--body-bg);border-radius:10px;padding:16px">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:var(--text-muted);margin-bottom:12px">Student Info</div>
          ${infoRow('Roll No', `<span class="mono" style="font-weight:700;color:var(--primary)">${s.roll_no}</span>`)}
          ${infoRow('Name', a?.full_name)}
          ${infoRow('CNIC', a?.cnic)}
          ${infoRow('Phone', a?.phone)}
          ${infoRow('Email', a?.email)}
          ${infoRow('Program', getProgramName(s.program_id))}
          ${infoRow('Session', getSessionName(s.session_id))}
          ${infoRow('Enrolled', fmtDate(s.enrollment_date))}
          ${infoRow('Status', `<span class="badge-custom ${s.status==='active'?'admitted':s.status==='graduated'?'review':'rejected'}">${s.status}</span>`)}
        </div>
      </div>
      <div class="col-md-6">
        <div style="background:var(--body-bg);border-radius:10px;padding:16px;margin-bottom:12px">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;color:var(--text-muted);margin-bottom:12px">Fee Summary</div>
          ${infoRow('Total Challans', challans.length)}
          ${infoRow('Total Due', `<strong>₨ ${totalDue.toLocaleString()}</strong>`)}
          ${infoRow('Total Paid', `<strong style="color:var(--success)">₨ ${totalPaid.toLocaleString()}</strong>`)}
          ${infoRow('Outstanding', `<strong style="color:var(--danger)">₨ ${(totalDue-totalPaid).toLocaleString()}</strong>`)}
        </div>
        <div style="background:#fff3cd;border-radius:10px;padding:14px;border-left:3px solid var(--warning)">
          <div style="font-size:12px;color:var(--warning);font-weight:600">
            <i class="bi bi-info-circle"></i> Go to Challans module to manage fee payments for this student.
          </div>
        </div>
      </div>
    </div>`;

  document.getElementById('sharedModalTitle').textContent = `Student — ${s.roll_no}`;
  document.getElementById('sharedModalBody').innerHTML = body;
  document.getElementById('sharedModalFooter').innerHTML = `
    <button class="btn-outline-custom" data-bs-dismiss="modal">Close</button>
    <button class="btn-primary-custom" onclick="openStudentForm(${id});bootstrap.Modal.getInstance(document.getElementById('sharedModal')).hide()">
      <i class="bi bi-pencil"></i> Edit
    </button>`;
  new bootstrap.Modal(document.getElementById('sharedModal')).show();
};

window.deleteStudent = function(id) {
  const s = DB.get('students').find(x => x.id === id);
  const a = DB.get('applications').find(x => x.id === s?.application_id);
  confirmDelete(`Delete student "${a?.full_name}" (${s?.roll_no})?`, () => {
    DB.set('students', DB.get('students').filter(x => x.id !== id));
    showToast('Student deleted', 'danger');
    renderStudentsTable();
    renderStudentStatPills();
  });
};

window.exportStudentsCSV = function() {
  const data = DB.get('students');
  const apps = DB.get('applications');
  if (!data.length) { showToast('No students to export', 'warning'); return; }
  const headers = ['ID','Roll No','Name','CNIC','Phone','Email','Program','Session','Enrolled','Status'];
  const rows = data.map(s => {
    const a = apps.find(x => x.id === s.application_id);
    return [
      s.id, s.roll_no, a?.full_name, a?.cnic, a?.phone, a?.email,
      DB.get('programs').find(p=>p.id==s.program_id)?.code||'',
      DB.get('sessions').find(x=>x.id==s.session_id)?.name||'',
      s.enrollment_date, s.status
    ].map(v=>`"${v||''}"`).join(',');
  });
  const csv = [headers.join(','), ...rows].join('\n');
  const el = document.createElement('a');
  el.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
  el.download = `students_${new Date().toISOString().slice(0,10)}.csv`;
  el.click();
  showToast('Students exported', 'success');
};