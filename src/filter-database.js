// ========================================
// TUTORMATCH AI — FILTER DATABASE v2.0
// Фильтрация базы школ и тарифов
// Программная проверка бюджета
// ========================================

const input = $input.first().json;

const q = input.questionnaire;
const db = input.database;

if (!q || !db) {

  throw new Error(
    "Не получена анкета или база данных."
  );

}

// ========================================
// 1. ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ========================================

function normalize(value) {

  return String(value ?? "")
    .toLowerCase()
    .replace(/ё/g, "е")
    .trim();

}

function numberOrNull(value) {

  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {

    return null;

  }

  const n = Number(value);

  return Number.isFinite(n) && n > 0
    ? n
    : null;

}

// ========================================
// 2. ПАРАМЕТРЫ АНКЕТЫ
// ========================================

const grade = Number(
  q["класс"]
);

const exam = normalize(
  q["экзамен"]
);

const subjects = (
  q["предметы"] || []
).map(normalize);

const budget = Number(
  q["бюджет ₽/мес"]
);

const preferredFormat = normalize(
  q["формат"]
);

const preferredSupport = normalize(
  q["поддержка"]
);

const payment = normalize(
  q["оплата"]
);

// ========================================
// 3. ПРОВЕРКА АНКЕТЫ
// ========================================

if (![9, 11].includes(grade)) {

  throw new Error(
    "Допустимый класс: 9 или 11."
  );

}

if (!["огэ", "егэ"].includes(exam)) {

  throw new Error(
    "Некорректный тип экзамена."
  );

}

if (
  subjects.length < 1 ||
  subjects.length > 3
) {

  throw new Error(
    "Количество предметов должно быть от 1 до 3."
  );

}

if (
  !Number.isFinite(budget) ||
  budget <= 0
) {

  throw new Error(
    "Некорректный бюджет."
  );

}

// ========================================
// 4. ПОЛУЧАЕМ ДАННЫЕ ИЗ БАЗЫ
// ========================================

const schools = db["Школы"];

const tariffs = db["Тарифы"];

const discounts = db["Скидки"];

if (
  !Array.isArray(schools) ||
  !Array.isArray(tariffs) ||
  !Array.isArray(discounts)
) {

  throw new Error(
    "Некорректная структура базы данных."
  );

}

const schoolMap = new Map(

  schools.map(s => [

    normalize(s["Школа"]),

    s

  ])

);

// ========================================
// 5. ОБЯЗАТЕЛЬНАЯ ФИЛЬТРАЦИЯ
// ПО КЛАССУ И ЭКЗАМЕНУ
// ========================================

const eligible = tariffs.filter(t => {

  const classFrom = Number(
    t["Класс от"]
  );

  const classTo = Number(
    t["Класс до"]
  );

  const tariffExam = normalize(
    t["Экзамен"]
  );

  return (

    grade >= classFrom &&

    grade <= classTo &&

    tariffExam.includes(exam)

  );

});

// ========================================
// 6. АНАЛИЗ КАЖДОГО ТАРИФА
// ========================================

const candidates = eligible.map(t => {

  const schoolKey = normalize(
    t["Школа"]
  );

  const school =
    schoolMap.get(schoolKey) || {};

  const description =
    t["Что входит (проверка ДЗ, созвоны, куратор, программа)"];

  const comment =
    school["Комментарий"] || "";

  const warnings = [];

  // --------------------------------------
  // 6.1. ПРОВЕРКА ПРЕДМЕТОВ
  // --------------------------------------

  const subjectEvidence = normalize(

    [

      t["Предмет (или «Все предметы»)"],

      description,

      comment

    ]

    .filter(Boolean)

    .join(" ")

  );

  const mentionedSubjects =
    subjects.filter(subject =>

      subjectEvidence.includes(subject)

    );

  const subjectsToVerify =
    subjects.filter(subject =>

      !mentionedSubjects.includes(subject)

    );

  if (subjectsToVerify.length > 0) {

    warnings.push(

      "Необходимо проверить наличие предметов: " +

      subjectsToVerify.join(", ")

    );

  }

  const subjectStatus =
    "Требуется проверка по данным базы";

  // --------------------------------------
  // 6.2. ПОЛУЧАЕМ СТОИМОСТЬ
  // --------------------------------------

  const monthlyPrice = numberOrNull(

    t["Цена ₽ в месяц (помесячно)"]

  );

  const fullPrice = numberOrNull(

    t["Цена ₽ за весь период (сразу)"]

  );

  const months = numberOrNull(

    t["Срок периода (мес)"]

  );

  // --------------------------------------
  // 6.3. ОПРЕДЕЛЯЕМ БАЗИС ЦЕНЫ
  // --------------------------------------

  const isPackage = [

    "сотка",

    "parta"

  ].includes(schoolKey);

  let comparisonPrice = null;

  let priceBasis =
    "Требуется проверка базиса цены";

  if (isPackage) {

    priceBasis =
      "Пакет предметов";

    // Помесячная оплата

    if (payment === "помесячно") {

      comparisonPrice = monthlyPrice;

    }

    // Оплата сразу за период

    else if (

      payment === "сразу за период" &&

      fullPrice !== null &&

      months !== null

    ) {

      comparisonPrice =
        fullPrice / months;

    }

  }

  // --------------------------------------
  // 6.4. ПРОВЕРЯЕМ БЮДЖЕТ
  // --------------------------------------

  let budgetStatus =
    "Требуется проверка стоимости";

  let budgetDifference = null;

  if (comparisonPrice !== null) {

    if (comparisonPrice <= budget) {

      budgetStatus =
        "Предварительно в бюджете";

    } else {

      budgetStatus =
        "Выше бюджета";

      budgetDifference = Math.round(

        comparisonPrice - budget

      );

      warnings.push(

        "Превышение бюджета: " +

        budgetDifference +

        " ₽/мес"

      );

    }

  } else {

    warnings.push(

      "Необходимо проверить базис цены " +

      "и стоимость всех предметов."

    );

  }

  // --------------------------------------
  // 6.5. ПРОГРАММНАЯ ПРОВЕРКА БЮДЖЕТА
  // НОВЫЙ БЛОК
  // --------------------------------------

  let budgetCheck = {

    status: "unknown",

    monthly_cost: null,

    parent_budget: budget,

    remaining_budget: null,

    explanation:

      "Недостаточно данных для расчёта стоимости."

  };

  if (comparisonPrice !== null) {

    const difference =
      budget - comparisonPrice;

    budgetCheck = {

      status:

        difference >= 0

          ? "within_budget"

          : "above_budget",

      monthly_cost:
        comparisonPrice,

      parent_budget:
        budget,

      remaining_budget:
        Math.round(difference),

      explanation:

        difference >= 0

          ? "Расчётная стоимость укладывается в бюджет."

          : "Расчётная стоимость превышает бюджет."

    };

    if (isPackage) {

      budgetCheck.explanation +=

        " Сравнивается стоимость всего пакета. " +

        "Отдельная цена одного предмета не требуется. " +

        "Наличие нужных предметов и актуальность " +

        "условий пакета необходимо проверить.";

    }

  }

  // --------------------------------------
  // 6.6. ПРОВЕРЯЕМ ФОРМАТ ОБУЧЕНИЯ
  // --------------------------------------

  const format = normalize(
    t["Формат"]
  );

  let formatStatus;

  if (preferredFormat === "не важно") {

    formatStatus =
      "Не ограничен";

  } else if (

    !format ||

    format === "данных нет"

  ) {

    formatStatus =
      "Данных нет";

  } else {

    const formatMatches =

      preferredFormat === "группа"

        ? format === "группа"

        : format.includes(preferredFormat);

    formatStatus = formatMatches

      ? "Совпадает"

      : "Не совпадает";

  }

  if (formatStatus === "Не совпадает") {

    warnings.push(

      "Формат обучения отличается от желаемого."

    );

  }

  // --------------------------------------
  // 6.7. ПРОВЕРЯЕМ ТИП ПОДДЕРЖКИ
  // --------------------------------------

  const support = normalize(
    t["Поддержка"]
  );

  let supportStatus;

  if (preferredSupport === "не важно") {

    supportStatus =
      "Не ограничена";

  } else if (

    !support ||

    support === "данных нет"

  ) {

    supportStatus =
      "Данных нет";

  } else {

    supportStatus =

      support.includes(preferredSupport)

        ? "Совпадает"

        : "Не совпадает";

  }

  if (supportStatus === "Не совпадает") {

    warnings.push(

      "Тип поддержки отличается от желаемого."

    );

  }

  // --------------------------------------
  // 6.8. ПРОВЕРЯЕМ РАСПИСАНИЕ
  // --------------------------------------

  const schedule =
    t["Расписание"];

  const scheduleStatus =

    !schedule ||

    normalize(schedule) === "данных нет"

      ? "Данных нет"

      : "Сопоставить с анкетой";

  // --------------------------------------
  // 6.9. ПРОВЕРЯЕМ УСЛОВИЯ ОПЛАТЫ
  // --------------------------------------

  let paymentStatus =
    "Данных нет";

  if (

    payment === "помесячно" &&

    monthlyPrice !== null

  ) {

    paymentStatus =
      "Цена указана, условия уточнить";

  }

  else if (

    payment === "сразу за период" &&

    fullPrice !== null

  ) {

    paymentStatus =
      "Цена указана, условия уточнить";

  }

  // --------------------------------------
  // 6.10. ФОРМИРУЕМ КАРТОЧКУ ТАРИФА
  // --------------------------------------

  return {

    school:
      t["Школа"],

    tariff:
      t["Название тарифа"],

    class_from:
      t["Класс от"],

    class_to:
      t["Класс до"],

    exam:
      t["Экзамен"],

    subject_field:
      t["Предмет (или «Все предметы»)"],

    mentioned_subjects:
      mentionedSubjects,

    subjects_to_verify:
      subjectsToVerify,

    subject_status:
      subjectStatus,

    format:
      t["Формат"],

    format_status:
      formatStatus,

    support:
      t["Поддержка"],

    support_status:
      supportStatus,

    monthly_price_raw:
      t["Цена ₽ в месяц (помесячно)"],

    full_price_raw:
      t["Цена ₽ за весь период (сразу)"],

    months:
      months,

    price_basis:
      priceBasis,

    monthly_for_comparison:
      comparisonPrice,

    budget_status:
      budgetStatus,

    budget_check:
      budgetCheck,

    budget_difference:
      budgetDifference,

    payment_status:
      paymentStatus,

    group_size:
      t["Размер группы"],

    schedule:
      schedule,

    schedule_status:
      scheduleStatus,

    description:
      description,

    website:
      school["Сайт"],

    trial_lesson:
      school["Условия пробного занятия"],

    school_comment:
      comment,

    checked_at:
      t["Дата проверки"],

    data_status:
      t["Статус данных"],

    school_checked_at:
      school["Дата проверки"],

    school_data_status:
      school["Статус данных"],

    excel_row:
      t["Строка Excel"],

    warnings:
      warnings

  };

});

// ========================================
// 7. РАСПРЕДЕЛЯЕМ ТАРИФЫ ПО БЮДЖЕТУ
// ========================================

const withinBudget = candidates.filter(

  t =>

    t.budget_check.status ===

    "within_budget"

);

const requiresVerification = candidates.filter(

  t =>

    t.budget_check.status ===

    "unknown"

);

const aboveBudget = candidates.filter(

  t =>

    t.budget_check.status ===

    "above_budget"

);

// Сортируем варианты выше бюджета
// по минимальному превышению

aboveBudget.sort(

  (a, b) =>

    a.budget_difference -

    b.budget_difference

);

// ========================================
// 8. ОТБИРАЕМ СКИДКИ
// ========================================

const eligibleSchools = new Set(

  candidates.map(

    t => normalize(t.school)

  )

);

const relevantDiscounts = discounts.filter(

  d => eligibleSchools.has(

    normalize(d["Школа"])

  )

);

// Скидки не применяются автоматически.

// ========================================
// 9. ФОРМИРУЕМ СТАТИСТИКУ
// ========================================

const filterStats = {

  total_schools:
    schools.length,

  total_tariffs:
    tariffs.length,

  total_discounts:
    discounts.length,

  eligible_schools:
    eligibleSchools.size,

  eligible_tariffs:
    eligible.length,

  within_budget:
    withinBudget.length,

  requires_verification:
    requiresVerification.length,

  above_budget:
    aboveBudget.length,

  excluded_by_class_or_exam:
    tariffs.length - eligible.length

};

// ========================================
// 10. ПРАВИЛА ДЛЯ ДАЛЬНЕЙШЕЙ ОБРАБОТКИ
// ========================================

const rules = [

  "Использовать только сведения из базы.",

  "Класс, экзамен, предметы и бюджет являются обязательными критериями.",

  "Формат, поддержка, расписание и способ оплаты являются мягкими критериями.",

  "Соответствие бюджету не означает полного соответствия анкете.",

  "Если цена всего пакета укладывается в бюджет, отдельная цена одного предмета не требуется.",

  "Наличие запрошенных предметов необходимо проверять отдельно.",

  "Неизвестный базис цены требует дополнительной проверки.",

  "Не применять скидки автоматически.",

  "Не выдавать альтернативы выше бюджета за точные совпадения.",

  "Соблюдать правила R8 и R9 при формировании итоговой подборки.",

  "Не гарантировать баллы и результаты обучения."

];

// ========================================
// 11. ПЕРЕДАЁМ ДАННЫЕ В RANK CANDIDATES
// ========================================

return [

  {

    json: {

      questionnaire:
        q,

      service_price:
        input.service_price,

      payment_status:
        input.payment_status,

      filter_stats:
        filterStats,

      candidates: {

        within_budget:
          withinBudget,

        requires_verification:
          requiresVerification,

        above_budget:
          aboveBudget

      },

      discounts:
        relevantDiscounts,

      rules:
        rules

    }

  }

];
