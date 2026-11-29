#!/usr/bin/env python3
"""Build seed JSON for the standalone app from the Whacka export.

- Flattens export records ({id, createdAt, data:{...}} -> flat row).
- Aligns doctors/specialties/prices to the approved demo roster (same as the
  Odoo demo website): 9 clinics incl. dental, consultation prices 300-500.
- Remaps lab/radiology order statuses to the 6-step workflow.
- Generates one invoice per seed visit so billing screens are filled.
"""
import json, os, datetime

SRC = '/tmp/export/data'
OUT = os.path.join(os.path.dirname(__file__), '..', 'data', 'seed')
os.makedirs(OUT, exist_ok=True)

def load(name):
    rows = json.load(open(os.path.join(SRC, f'{name}.json'), encoding='utf-8'))
    out = []
    for r in rows:
        d = dict(r['data'])
        d.pop('_createdBy', None)
        d['createdAt'] = r.get('createdAt')
        out.append(d)
    return out

def save(name, rows):
    with open(os.path.join(OUT, f'{name}.json'), 'w', encoding='utf-8') as f:
        json.dump(rows, f, ensure_ascii=False, indent=1)
    print(name, len(rows))

# ---- approved roster: empId -> (name, role, department) --------------------
ROSTER = {
    'EMP-001': ('د. محمد رأفت',     'استشاري باطنة',          'الباطنة'),
    'EMP-002': ('د. هالة عبد الحميد', 'استشاري قلب',           'القلب'),
    'EMP-003': ('د. طارق منصور',    'استشاري عظام',           'العظام'),
    'EMP-004': ('د. سامح فؤاد',     'استشاري أطفال',          'الأطفال'),
    'EMP-005': ('د. نيرمين صلاح',   'استشاري نساء وتوليد',    'النساء والتوليد'),
    'EMP-006': ('د. ياسمين كمال',   'استشاري جلدية',          'الجلدية'),
    'EMP-007': ('د. خالد سعيد',     'استشاري أنف وأذن',       'الأنف والأذن والحنجرة'),
    'EMP-008': ('د. أحمد عادل',     'طبيب أسنان',             'الأسنان'),
    'EMP-009': ('د. مروة إبراهيم',  'استشاري عيون',           'العيون'),
    'EMP-010': ('د. ماجدة سليم',    'استشاري أشعة تشخيصية',   'الأشعة'),
    'EMP-011': ('د. أيمن زكي',      'استشاري تحاليل طبية',    'المعمل'),
}

DOCTOR_BY_SPECIALTY = {  # old specialty label -> (doctor, specialty, price)
    'باطنة عامة':        ('د. محمد رأفت',     'باطنة',        400),
    'قلب وأوعية دموية':  ('د. هالة عبد الحميد', 'قلب',         500),
    'أطفال وحديثي الولادة': ('د. سامح فؤاد',  'أطفال',        350),
}

ORDER_STATUS = {'مكتمل': 'تم التسليم للمريض', 'قيد التنفيذ': 'جاري التنفيذ', 'مجدول': 'تم الطلب'}

# ---- employees --------------------------------------------------------------
emps = load('employees')
for e in emps:
    if e['empId'] in ROSTER:
        e['name'], e['role'], e['department'] = ROSTER[e['empId']]
save('employees', emps)
name_by_emp = {e['empId']: e['name'] for e in emps}

# ---- payroll ----------------------------------------------------------------
pay = load('payroll')
for p in pay:
    p['name'] = name_by_emp.get(p['empId'], p['name'])
save('payroll', pay)

# ---- patients ---------------------------------------------------------------
pts = load('patients')
save('patients', pts)
name_by_mrn = {p['mrn']: p['name'] for p in pts}

# ---- visits -----------------------------------------------------------------
visits = []
for v in load('visits'):
    doc, spec, amount = DOCTOR_BY_SPECIALTY.get(v['specialty'], (v['doctor'], v['specialty'], v['amount']))
    visits.append({
        'visitId': v['visitId'], 'mrn': v['mrn'], 'patientName': v.get('patientName') or name_by_mrn.get(v['mrn'], ''),
        'doctor': doc, 'specialty': spec, 'date': v['date'],
        'stage': 'تم' if v['status'] == 'مدفوع' else 'جاري',
        'vitals': {'bp': '', 'pulse': '', 'temp': '', 'weight': ''},
        'complaint': '', 'diagnosis': v.get('diagnosis', ''), 'prescription': '', 'followUp': '',
        'payment': v['payment'], 'insurer': None if v['insurer'] in ('—', '') else v['insurer'],
        'amount': amount, 'status': v['status'], 'orders': v.get('orders', []),
        'createdAt': v['createdAt'],
    })
save('visits', visits)

# ---- orders -----------------------------------------------------------------
orders = []
for o in load('orders'):
    orders.append({
        'orderNo': o['orderNo'], 'type': o['type'], 'test': o['test'],
        'bodyPart': 'الصدر' if o['orderNo'] == 'RAD-0001' else ('البطن والحوض' if o['orderNo'] == 'RAD-0002' else ''),
        'mrn': o['mrn'], 'patientName': o.get('patientName', ''),
        'visitId': next((v['visitId'] for v in visits if o['orderNo'] in v['orders']), None),
        'date': o['date'], 'price': o['price'],
        'status': ORDER_STATUS.get(o['status'], o['status']),
        'result': 'طبيعي' if o['status'] == 'مكتمل' else '',
        'createdAt': o['createdAt'],
    })
save('orders', orders)

# ---- pharmacy, insurers, leaves ---------------------------------------------
save('pharmacy', load('pharmacy'))
save('insurers', load('insurers'))
save('leaves', load('leaves'))

# ---- invoices (one per seed visit) ------------------------------------------
invoices = []
for i, v in enumerate(visits, start=1):
    lines = [{'label': f"كشف {v['specialty']} - {v['doctor']}", 'qty': 1, 'price': v['amount']}]
    for no in v['orders']:
        o = next((x for x in orders if x['orderNo'] == no), None)
        if o:
            lines.append({'label': f"{o['test']} ({'تحليل' if o['type'] == 'معمل' else 'أشعة'})", 'qty': 1, 'price': o['price']})
    subtotal = sum(l['qty'] * l['price'] for l in lines)
    vat = round(subtotal * 0.14)
    invoices.append({
        'id': f'INV-10{i:02d}', 'visitId': v['visitId'], 'mrn': v['mrn'], 'patientName': v['patientName'],
        'date': v['date'], 'lines': lines, 'subtotal': subtotal, 'vat': vat, 'total': subtotal + vat,
        'kind': v['payment'], 'insurer': v['insurer'],
        'status': 'مدفوعة' if v['status'] == 'مدفوع' else 'غير مدفوعة',
        'createdAt': v['createdAt'],
    })
save('invoices', invoices)

# ---- empty collections ------------------------------------------------------
save('bookings', [])
save('messages', [])
