import {
  Stethoscope, HeartPulse, Bone, Baby, Flower2, Sparkles, Ear, Smile, Eye,
} from 'lucide-react'
import { fmtMoney } from '../lib/settings'

export const HERO_IMAGE = '/assets/hero.webp'

export const CLINIC = {
  brand: 'نور كير',
  name: 'مجمع النور الطبي',
  vatNo: '300123456789003', // رقم ضريبي تجريبي للعرض فقط
  tagline: 'رعاية متكاملة تحت سقف واحد',
  phone: '+966 11 555 0100',
  phoneHref: '+966115550100',
  email: 'info@clinic-demo.example',
  address: 'الرياض، السعودية (بيانات تجريبية)',
  hours: [
    { label: 'السبت – الخميس', value: '9 ص – 12 م، و2 م – 6 م' },
    { label: 'الجمعة', value: 'إجازة' },
    { label: 'المعمل والأشعة', value: '8 ص – 8 م' },
  ],
}

export const NAV = [
  { to: '/', label: 'الرئيسية' },
  { to: '/clinics', label: 'العيادات' },
  { to: '/lab', label: 'المعمل' },
  { to: '/radiology', label: 'الأشعة' },
  { to: '/about', label: 'من نحن' },
  { to: '/contact', label: 'تواصل معنا' },
  { to: '/portal', label: 'بوابة المريض' },
]

export const STATS = [
  { value: '9', label: 'عيادات تخصصية' },
  { value: 'معمل', label: 'تحاليل شاملة' },
  { value: 'أشعة', label: 'تشخيص دقيق' },
  { value: '6', label: 'أيام في الأسبوع' },
]

export const SPECIALTIES = [
  {
    id: 'internal', name: 'باطنة', doctor: 'د. محمد العتيبي', title: 'استشاري باطنة',
    price: 400, icon: Stethoscope, days: 'السبت – الخميس',
    desc: 'متابعة الأمراض المزمنة والضغط والسكري وأمراض الجهاز الهضمي.',
  },
  {
    id: 'cardio', name: 'قلب', doctor: 'د. هالة القحطاني', title: 'استشاري قلب',
    price: 500, icon: HeartPulse, days: 'السبت – الخميس',
    desc: 'رسم قلب وإيكو، متابعة الضغط وضيق النفس وآلام الصدر.',
  },
  {
    id: 'pediatrics', name: 'أطفال', doctor: 'د. سعود الدوسري', title: 'استشاري أطفال',
    price: 350, icon: Baby, days: 'السبت – الخميس',
    desc: 'متابعة النمو والتطعيمات وحديثي الولادة والأمراض الموسمية.',
  },
  {
    id: 'obgyn', name: 'نساء وتوليد', doctor: 'د. نورة الشمري', title: 'استشاري نساء وتوليد',
    price: 450, icon: Flower2, days: 'السبت – الخميس',
    desc: 'متابعة الحمل، السونار النسائي، وصحة المرأة.',
  },
  {
    id: 'ortho', name: 'عظام', doctor: 'د. طارق الحربي', title: 'استشاري عظام',
    price: 450, icon: Bone, days: 'السبت – الخميس',
    desc: 'آلام الظهر والركبة، الكسور، والعلاج الطبيعي التأهيلي.',
  },
  {
    id: 'derma', name: 'جلدية', doctor: 'د. ياسمين الغامدي', title: 'استشاري جلدية',
    price: 400, icon: Sparkles, days: 'السبت – الخميس',
    desc: 'الأمراض الجلدية، علاج حبوب الوجه، والعناية بالشعر.',
  },
  {
    id: 'dental', name: 'أسنان', doctor: 'د. أحمد المطيري', title: 'طبيب أسنان',
    price: 300, icon: Smile, days: 'السبت – الخميس',
    desc: 'حشو وتنظيف وتلميع الأسنان، الخلع، وعلاج اللثة.',
  },
  {
    id: 'ophtha', name: 'عيون', doctor: 'د. مروة الزهراني', title: 'استشاري عيون',
    price: 400, icon: Eye, days: 'السبت – الخميس',
    desc: 'قياس النظر، التهاب الملتحمة، ومتابعة ضغط العين.',
  },
  {
    id: 'ent', name: 'أنف وأذن وحنجرة', doctor: 'د. خالد العنزي', title: 'استشاري أنف وأذن',
    price: 400, icon: Ear, days: 'السبت – الخميس',
    desc: 'التهابات الجيوب، ضعف السمع، واللوزتين والجيوب الأنفية.',
  },
]

export const LAB_TESTS = [
  { name: 'صورة الدم الكاملة (CBC)', price: 120, note: 'لا يشترط صيام' },
  { name: 'سكر صائم', price: 60, note: 'صيام 8 ساعات' },
  { name: 'الهيموجلوبين السكري (HbA1c)', price: 250, note: 'لا يشترط صيام' },
  { name: 'وظائف كبد', price: 300, note: 'صيام 8 ساعات' },
  { name: 'وظائف كلى', price: 280, note: 'لا يشترط صيام' },
  { name: 'دهون الدم (Lipid profile)', price: 260, note: 'صيام 12 ساعة' },
  { name: 'هرمون الغدة الدرقية (TSH)', price: 200, note: 'يفضل الصباح' },
]

export const RADIOLOGY_TESTS = [
  { name: 'أشعة سينية (X-Ray)', price: 250, note: 'يفضل إحضار طلب الطبيب' },
  { name: 'سونار بطن وحوض', price: 350, note: 'صيام 6 ساعات مع المثانة ممتلئة' },
  { name: 'سونار حمل', price: 300, note: 'لا يتطلب تحضيرًا' },
  { name: 'أشعة مقطعية (CT)', price: 1800, note: 'شراب صبغة — صيام 4 ساعات' },
  { name: 'رنين مغناطيسي (MRI)', price: 2800, note: 'بدون معادن أو حديد في الجسم' },
  { name: 'رسم قلب (ECG)', price: 200, note: 'لا يتطلب تحضيرًا' },
  { name: 'إيكو على القلب', price: 700, note: 'يفضل حجز موعد مسبق' },
]

export const WHY_US = [
  { title: 'فريق استشاري متخصص', text: 'تسع تخصصات تجمعها عيادة واحدة، مع متابعة مكتوبة لكل حالة.' },
  { title: 'تشخيص تحت سقف واحد', text: 'التحاليل والأشعة في نفس المكان، والنتيجة تُسلَّم إلكترونيًا.' },
  { title: 'أسعار واضحة قبل الحجز', text: 'كل سعر معلن مقدمًا، وتأمينك يُحسب في الاستقبال قبل الكشف.' },
  { title: 'مواعيد تحترم وقتك', text: 'حجز إلكتروني بحجز مؤكد، وتقليل الانتظار إلى أقل من ١٠ دقائق.' },
]

export const TEAM = [
  { name: 'د. محمد العتيبي', role: 'استشاري باطنة', note: 'زمالة الأمراض الباطنة — 15 عامًا خبرة' },
  { name: 'د. هالة القحطاني', role: 'استشاري قلب', note: 'زمالة القلب والأوعية — 18 عامًا خبرة' },
  { name: 'د. طارق الحربي', role: 'استشاري عظام', note: 'جراحات المفاصل والمناظير — 12 عامًا خبرة' },
  { name: 'د. سعود الدوسري', role: 'استشاري أطفال', note: 'حديثي الولادة والتغذية — 14 عامًا خبرة' },
  { name: 'د. نورة الشمري', role: 'استشاري نساء وتوليد', note: 'متابعة الحمل والسونار — 16 عامًا خبرة' },
  { name: 'د. ماجدة سليم', role: 'استشاري أشعة تشخيصية', note: 'الأشعة التشخيصية والمقطعية' },
]

export const ABOUT_NUMBERS = [
  { value: 'أكثر من 12 ألف', label: 'زيارة سنويًا' },
  { value: '31', label: 'فردًا في فريق العمل' },
  { value: '5', label: 'شركات تأمين معتمدة' },
  { value: '2017', label: 'سنة التأسيس' },
]

export const CLINIC_SLOTS = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30']
export const SERVICE_SLOTS = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00']

export const AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
export const AR_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر']

export function formatDateAr(iso) {
  if (!iso) return ''
  const [y, m, d] = iso.split('-').map(Number)
  return `${d} ${AR_MONTHS[m - 1]} ${y}`
}

export function egyptian(n) {
  return fmtMoney(n)
}
