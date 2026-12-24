// إعدادات الدوام: عدّلها من هنا فقط
const SETTINGS = {
  workStart: "08:00",
  workEnd: "15:00",
  breakStart: "11:00",
  breakEnd: "12:00",
  slotMinutes: 20,
  daysAhead: 14 // عدد الأيام القادمة التي نعرض منها أيام المناقشة
};

// أيام الأسبوع: 0 الأحد، 1 الإثنين، ... 6 السبت
const INSTRUCTORS = [
  { id: "ahmad",    name: "د. أحمد علي",   days: [0, 1] },
  { id: "sara",     name: "د.وليد حسام", days: [2, 3] },
  { id: "mohammad", name: "د. محمد حسن",   days: [1, 4] }
];

const COURSES = [
  { id: "web",      code: "MIS 231", name: "برمجة صفحات الويب",  instructorIds: ["ahmad", "sara"] },
  { id: "db",       code: "MIS 232", name: "قواعد البيانات",      instructorIds: ["sara", "mohammad"] },
  { id: "analysis", code: "MIS 331", name: "تحليل وتصميم النظم", instructorIds: ["ahmad", "mohammad"] }
];
