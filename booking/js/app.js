const STORAGE_KEY = "discussionBookings";

// حالة التطبيق: المرحلة الحالية واختيارات الطالب
const state = { step: 1, course: null, instructor: null, date: null, slot: null };

// اختصار للوصول إلى العناصر
const $ = (id) => document.getElementById(id);

/* ---------- التخزين المحلي ---------- */

// قراءة الحجوزات من localStorage (مصفوفة كائنات)
function loadBookings() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(data) ? data : [];
  } catch (error) {
    return [];
  }
}

// ترجع true إذا نجح الحفظ
function saveBookings(bookings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(bookings));
    return true;
  } catch (error) {
    return false;
  }
}

// الفترة محجوزة إذا تطابق المحاضر واليوم ووقت البداية (مهما كان المساق)
function isBooked(instructorId, date, start) {
  return loadBookings().some(
    (b) => b.instructorId === instructorId && b.date === date && b.start === start
  );
}

/* ---------- الوقت والأيام ---------- */

// "08:20" => 500 دقيقة
function toMinutes(time) {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

// 500 دقيقة => "08:20"
function toTime(total) {
  const hours = String(Math.floor(total / 60)).padStart(2, "0");
  const minutes = String(total % 60).padStart(2, "0");
  return `${hours}:${minutes}`;
}

// توليد الفترات تلقائيًا مع استبعاد أي فترة تتقاطع مع الاستراحة
function generateSlots() {
  const slots = [];
  const end = toMinutes(SETTINGS.workEnd);
  const breakStart = toMinutes(SETTINGS.breakStart);
  const breakEnd = toMinutes(SETTINGS.breakEnd);
  let start = toMinutes(SETTINGS.workStart);

  while (start + SETTINGS.slotMinutes <= end) {
    const finish = start + SETTINGS.slotMinutes;
    if (start < breakEnd && finish > breakStart) {
      start = breakEnd; // تخطي الاستراحة
      continue;
    }
    slots.push({ start: toTime(start), end: toTime(finish) });
    start = finish;
  }
  return slots;
}

// تواريخ الأيام القادمة التي يداوم فيها المحاضر (تبدأ من الغد)
function getDates(instructor) {
  const dates = [];
  for (let i = 1; i <= SETTINGS.daysAhead; i++) {
    const day = new Date();
    day.setDate(day.getDate() + i);
    if (instructor.days.includes(day.getDay())) {
      const month = String(day.getMonth() + 1).padStart(2, "0");
      const date = String(day.getDate()).padStart(2, "0");
      dates.push(`${day.getFullYear()}-${month}-${date}`);
    }
  }
  return dates;
}

function formatDate(date) {
  return new Date(`${date}T00:00`).toLocaleDateString("ar-EG-u-nu-latn", {
    weekday: "long", day: "numeric", month: "long", year: "numeric"
  });
}

/* ---------- عرض المراحل ---------- */

// إنشاء عنصر مع صنف ونص (textContent أكثر أمانًا من innerHTML)
function createElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

function addCard(tag, title, details, onClick) {
  const card = createElement("button", "card", "");
  card.type = "button";
  card.append(
    createElement("span", "tag", tag),
    createElement("strong", "", title),
    createElement("span", "muted", details)
  );
  card.addEventListener("click", onClick);
  $("cards").append(card);
}

function goTo(step) {
  state.step = step;
  state.slot = null;
  render();
}

// ترسم المرحلة الحالية حسب state
function render() {
  const titles = ["اختر المساق", "اختر المحاضر", "اختر يوم المناقشة", "اختر موعد المناقشة"];
  $("step-title").textContent = titles[state.step - 1];
  $("cards").replaceChildren();
  $("cards").hidden = state.step === 4;
  $("booking").hidden = state.step !== 4;
  $("back").hidden = state.step === 1;

  [...$("stepper").children].forEach((item, index) => {
    item.classList.toggle("active", index === state.step - 1);
    item.classList.toggle("done", index < state.step - 1);
  });

  // ملخص الاختيارات السابقة
  const summary = [];
  if (state.step > 1) summary.push(state.course.name);
  if (state.step > 2) summary.push(state.instructor.name);
  if (state.step > 3) summary.push(formatDate(state.date));
  $("step-info").textContent = summary.join(" ، ");

  if (state.step === 1) renderCourses();
  if (state.step === 2) renderInstructors();
  if (state.step === 3) renderDates();
  if (state.step === 4) {
    $("success").hidden = true;
    resetForm();
    renderSlots();
  }
}

function renderCourses() {
  COURSES.forEach((course) => {
    const names = INSTRUCTORS
      .filter((i) => course.instructorIds.includes(i.id))
      .map((i) => i.name)
      .join("، ");
    addCard(course.code, course.name, names, () => {
      state.course = course;
      goTo(2);
    });
  });
}

function renderInstructors() {
  INSTRUCTORS
    .filter((i) => state.course.instructorIds.includes(i.id))
    .forEach((instructor) => {
      const count = getDates(instructor).length;
      addCard("محاضر", instructor.name, `عدد أيام المناقشة: ${count}`, () => {
        state.instructor = instructor;
        goTo(3);
      });
    });
}

function renderDates() {
  const slots = generateSlots();
  getDates(state.instructor).forEach((date) => {
    const free = slots.filter((s) => !isBooked(state.instructor.id, date, s.start)).length;
    addCard(date, formatDate(date), `${free} فترة متاحة`, () => {
      state.date = date;
      goTo(4);
    });
  });
}

function renderSlots() {
  const container = $("slots");
  container.replaceChildren();
  let breakShown = false;

  const addBreak = () => {
    const text = `استراحة من ${SETTINGS.breakStart} إلى ${SETTINGS.breakEnd}`;
    container.append(createElement("div", "break-row", text));
    breakShown = true;
  };

  generateSlots().forEach((slot) => {
    if (!breakShown && toMinutes(slot.start) >= toMinutes(SETTINGS.breakEnd)) addBreak();

    const booked = isBooked(state.instructor.id, state.date, slot.start);
    const selected = state.slot !== null && state.slot.start === slot.start;

    const button = createElement("button", "slot", "");
    button.type = "button";
    button.disabled = booked;
    button.classList.add(booked ? "booked" : "free");
    button.classList.toggle("selected", selected);
    button.append(
      createElement("strong", "", `${slot.start} - ${slot.end}`),
      createElement("span", "", booked ? "محجوز" : selected ? "مختار" : "متاح")
    );
    button.firstChild.dir = "ltr";
    button.addEventListener("click", () => selectSlot(slot));
    container.append(button);
  });
}

function selectSlot(slot) {
  state.slot = slot;
  $("success").hidden = true;
  $("form-error").textContent = "";
  $("hint").hidden = true;
  $("booking-form").hidden = false;
  $("chosen-slot").textContent = `${slot.start} - ${slot.end}`;
  renderSlots();
}

/* ---------- التحقق والحجز ---------- */

const FIELDS = ["name", "studentId", "email", "project"];

// ترجع رسالة الخطأ، أو نصًا فارغًا إذا كانت القيمة صحيحة
function getError(field, input) {
  const value = input.value;
  const validity = input.validity; // نتيجة خصائص HTML

  if (value === "") return "هذا الحقل إلزامي.";

  if (field === "name") {
    if (value.length < 3 || value.length > 100) return "الاسم من 3 إلى 100 حرف.";
    if (validity.patternMismatch || !/^[\u0621-\u0652a-zA-Z ]+$/.test(value)) {
      return "الاسم يقبل الحروف العربية والإنجليزية والمسافات فقط.";
    }
  }
  if (field === "studentId" && !/^[0-9]{8}$/.test(value)) {
    return "الرقم الجامعي 8 أرقام بالضبط (0-9).";
  }
  if (field === "email") {
    if (value.length > 100 || validity.typeMismatch || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return "أدخل بريدًا صحيحًا، مثل student@example.com";
    }
  }
  if (field === "project" && (value.length < 5 || value.length > 100)) {
    return "عنوان المشروع من 5 إلى 100 حرف.";
  }
  return "";
}

// تنظف المسافات وتتحقق من حقل واحد وتعرض الخطأ بجواره
function validateField(field) {
  const input = $(field);
  input.value = input.value.trim().replace(/\s+/g, " ");
  const message = getError(field, input);
  $(`${field}-error`).textContent = message;
  input.setAttribute("aria-invalid", String(message !== ""));
  return message === "";
}

function resetForm() {
  $("booking-form").reset();
  $("booking-form").hidden = true;
  $("hint").hidden = false;
  $("form-error").textContent = "";
  FIELDS.forEach((field) => {
    $(`${field}-error`).textContent = "";
    $(field).removeAttribute("aria-invalid");
  });
}

function handleSubmit(event) {
  event.preventDefault();

  // map تفحص كل الحقول حتى تظهر كل الأخطاء معًا
  const results = FIELDS.map(validateField);
  if (results.includes(false) || state.slot === null) return;

  // تحقق أخير من أن الفترة ما زالت متاحة (ربما حُجزت من تبويب آخر)
  if (isBooked(state.instructor.id, state.date, state.slot.start)) {
    state.slot = null;
    resetForm();
    renderSlots();
    $("hint").textContent = "هذه الفترة حُجزت للتو، اختر فترة أخرى.";
    return;
  }

  const bookings = loadBookings();
  bookings.push({
    courseId: state.course.id,
    instructorId: state.instructor.id,
    date: state.date,
    start: state.slot.start,
    end: state.slot.end,
    name: $("name").value,
    studentId: $("studentId").value,
    email: $("email").value,
    project: $("project").value
  });

  if (!saveBookings(bookings)) {
    $("form-error").textContent = "تعذر حفظ الحجز. تأكد من أن المتصفح يسمح بالتخزين المحلي.";
    return;
  }

  const time = `${state.slot.start} - ${state.slot.end}`;
  state.slot = null;
  resetForm();
  renderSlots();
  $("hint").hidden = true;
  $("success").textContent =
    `تم الحجز بنجاح مع ${state.instructor.name}، ${formatDate(state.date)}، الساعة \u2066${time}\u2069.`;
  $("success").hidden = false;
}

/* ---------- ربط الأحداث ---------- */

$("booking-form").addEventListener("submit", handleSubmit);
$("back").addEventListener("click", () => goTo(state.step - 1));

// تحديث الشاشة إذا تغيرت الحجوزات من تبويب آخر
window.addEventListener("storage", () => {
  if (state.step === 4) renderSlots();
});

render();
