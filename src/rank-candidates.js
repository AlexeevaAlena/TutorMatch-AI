// ========================================
// TUTORMATCH AI — RANK CANDIDATES v2.0
// Предварительный отбор и ранжирование
// До 5 разных школ
// ========================================

const input = $input.first().json;

const q = input.questionnaire;
const c = input.candidates;

if (!q || !c) {
  throw new Error(
    "Не получены данные Filter Database."
  );
}

// ========================================
// 1. НАСТРОЙКИ
// ========================================

const MAX_SCHOOLS = 5;

// ========================================
// 2. ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ========================================

function normalize(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/ё/g, "е")
    .trim();
}

function hasPreference(value) {

  const text = normalize(value);

  return ![
    "",
    "не важно",
    "неважно",
    "любой",
    "любое",
    "без предпочтений",
    "нет предпочтений"
  ].includes(text);

}

function positiveNumber(value) {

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
// 3. ПАРАМЕТРЫ АНКЕТЫ
// ========================================

const subjects = (
  q["предметы"] || []
).map(normalize);

const subjectCount = subjects.length;

const budget = Number(
  q["бюджет ₽/мес"]
);

const preferredFormat =
  q["формат"];

const preferredSupport =
  q["поддержка"];

const preferredSchedule =
  q["расписание"];

const preferredPayment =
  q["оплата"];

const payment = normalize(
  preferredPayment
);

const maxScore = [
  preferredFormat,
  preferredSupport,
  preferredSchedule,
  preferredPayment
].filter(hasPreference).length;

if (
  !Number.isFinite(budget) ||
  budget <= 0
) {
  throw new Error(
    "Некорректный бюджет в анкете."
  );
}

if (
  subjectCount < 1 ||
  subjectCount > 3
) {
  throw new Error(
    "Количество предметов должно быть от 1 до 3."
  );
}

// ========================================
// 4. ОБЪЕДИНЯЕМ КАНДИДАТОВ
// ========================================

const candidates = [

  ...(c.within_budget || []),

  ...(c.requires_verification || []),

  ...(c.above_budget || [])

];

// ========================================
// 5. ПРЕДВАРИТЕЛЬНАЯ ОЦЕНКА ЦЕНЫ
// ========================================

function estimatePrice(t) {

  // Используем ранее рассчитанную цену,
  // если базис стоимости известен.

  const calculated = positiveNumber(
    t.monthly_for_comparison
  );

  if (calculated !== null) {

    return calculated;

  }

  const monthly = positiveNumber(
    t.monthly_price_raw
  );

  const full = positiveNumber(
    t.full_price_raw
  );

  const months = positiveNumber(
    t.months
  );

  let basePrice = null;

  // Помесячная оплата

  if (payment === "помесячно") {

    basePrice = monthly;

  }

  // Оплата сразу за период

  else if (
    payment === "сразу за период" &&
    full !== null &&
    months !== null
  ) {

    basePrice = full / months;

  }

  if (basePrice === null) {

    return null;

  }

  // Для одного предмета используем
  // указанную предварительную цену.

  if (subjectCount === 1) {

    return basePrice;

  }

  // Для нескольких предметов
  // без известного базиса цены
  // не делаем предположений.

  return null;

}

// ========================================
// 6. ОЦЕНИВАЕМ КАЖДЫЙ ТАРИФ
// ========================================

const ranked = candidates.map(t => {

  let score = 0;

  const matches = [];
  const mismatches = [];
  const unknown = [];

  // --------------------------------------
  // Мягкий критерий 1: формат
  // --------------------------------------

  if (hasPreference(preferredFormat)) {

    if (
      t.format_status === "Совпадает"
    ) {

      score++;

      matches.push("Формат");

    } else if (
      t.format_status === "Не совпадает"
    ) {

      mismatches.push("Формат");

    } else {

      unknown.push("Формат");

    }

  }

  // --------------------------------------
  // Мягкий критерий 2: поддержка
  // --------------------------------------

  if (hasPreference(preferredSupport)) {

    if (
      t.support_status === "Совпадает"
    ) {

      score++;

      matches.push("Поддержка");

    } else if (
      t.support_status === "Не совпадает"
    ) {

      mismatches.push("Поддержка");

    } else {

      unknown.push("Поддержка");

    }

  }

  // --------------------------------------
  // Мягкий критерий 3: расписание
  // --------------------------------------

  if (hasPreference(preferredSchedule)) {

    const actual = normalize(
      t.schedule
    );

    const preferred = normalize(
      preferredSchedule
    );

    if (
      actual &&
      actual === preferred &&
      actual !== "данных нет"
    ) {

      score++;

      matches.push("Расписание");

    } else {

      unknown.push("Расписание");

    }

  }

  // --------------------------------------
  // Мягкий критерий 4: способ оплаты
  // --------------------------------------

  if (hasPreference(preferredPayment)) {

    // Наличие месячной цены
    // не подтверждает условия оплаты.

    unknown.push("Способ оплаты");

  }

  // --------------------------------------
  // Проверка предметов
  // --------------------------------------

  const subjectField = normalize(
    t.subject_field
  );

  const explicitSubjects = subjectField

    .split(/[,;\/\n]+/)

    .map(s => s.trim())

    .filter(Boolean);

  const subjectMatch = subjects.every(
    s => explicitSubjects.includes(s)
  );

  // --------------------------------------
  // Предварительная оценка стоимости
  // --------------------------------------

  const estimate = estimatePrice(t);

  const withinBudget =
    t.budget_status ===
      "Предварительно в бюджете";

  const aboveBudget =
    t.budget_status ===
      "Выше бюджета";

  let pricePriority;
  let priority;
  let category;

  // Подтверждённое расчётом
  // превышение бюджета

  if (aboveBudget) {

    pricePriority = 3;

    priority = 3;

    category =
      "Альтернатива выше бюджета";

  }

  // Предварительная цена
  // укладывается в бюджет

  else if (
    estimate !== null &&
    estimate <= budget
  ) {

    pricePriority = 0;

    if (
      withinBudget &&
      subjectMatch
    ) {

      priority = 0;

      category =
        "Предварительное совпадение";

    } else {

      priority = 1;

      category =
        "Предварительно в бюджете, условия уточнить";

    }

  }

  // Стоимость неизвестна

  else if (estimate === null) {

    pricePriority = 1;

    priority = 2;

    category =
      "Стоимость и условия уточнить";

  }

  // Предварительная цена
  // превышает бюджет

  else {

    pricePriority = 2;

    priority = 3;

    category =
      "Предварительно выше бюджета";

  }

  const budgetDifference =
    estimate === null

      ? null

      : Math.max(
          0,
          Math.round(estimate - budget)
        );

  // Возвращаем оценённый тариф

  return {

    ...t,

    score: score,

    max_score: maxScore,

    priority: priority,

    category: category,

    soft_matches: matches,

    soft_mismatches: mismatches,

    soft_unknown: unknown,

    explicit_subject_match:
      subjectMatch,

    estimated_monthly_price:
      estimate,

    price_priority:
      pricePriority,

    estimated_budget_difference:
      budgetDifference

  };

});

// ========================================
// 7. СОРТИРУЕМ КАНДИДАТОВ
// ========================================

ranked.sort((a, b) => {

  // 1. Приоритет соответствия бюджету

  if (
    a.price_priority !==
    b.price_priority
  ) {

    return (
      a.price_priority -
      b.price_priority
    );

  }

  // 2. Для дорогих альтернатив
  // минимальное превышение бюджета

  if (a.price_priority >= 2) {

    const diffA =
      a.estimated_budget_difference ??
      Infinity;

    const diffB =
      b.estimated_budget_difference ??
      Infinity;

    if (diffA !== diffB) {

      return diffA < diffB ? -1 : 1;

    }

  }

  // 3. Явное совпадение предметов

  if (
    a.explicit_subject_match !==
    b.explicit_subject_match
  ) {

    return a.explicit_subject_match
      ? -1
      : 1;

  }

  // 4. Баллы мягких критериев

  if (a.score !== b.score) {

    return b.score - a.score;

  }

  // 5. Меньше несоответствий

  if (
    a.soft_mismatches.length !==
    b.soft_mismatches.length
  ) {

    return (
      a.soft_mismatches.length -
      b.soft_mismatches.length
    );

  }

  // 6. При равных условиях
  // более доступный тариф выше

  const priceA =
    a.estimated_monthly_price ??
    Infinity;

  const priceB =
    b.estimated_monthly_price ??
    Infinity;

  if (priceA !== priceB) {

    return priceA < priceB ? -1 : 1;

  }

  // 7. При полном равенстве
  // используем порядок строк Excel

  return (
    Number(a.excel_row || 0) -
    Number(b.excel_row || 0)
  );

});

// ========================================
// 8. ВЫБИРАЕМ ДО ПЯТИ РАЗНЫХ ШКОЛ
// ========================================

const selected = [];

const usedSchools = new Set();

for (const tariff of ranked) {

  const key = normalize(
    tariff.school
  );

  if (
    !key ||
    usedSchools.has(key)
  ) {

    continue;

  }

  selected.push(tariff);

  usedSchools.add(key);

  if (
    selected.length >= MAX_SCHOOLS
  ) {

    break;

  }

}

// ========================================
// 9. СОХРАНЯЕМ СКИДКИ ВЫБРАННЫХ ШКОЛ
// ========================================

const selectedDiscounts = (

  input.discounts || []

).filter(d =>

  usedSchools.has(

    normalize(d["Школа"])

  )

);

// ========================================
// 10. ФОРМИРУЕМ СТАТИСТИКУ
// ========================================

const rankingStats = {

  total_candidates:
    candidates.length,

  selected_schools:
    usedSchools.size,

  selected_tariffs:
    selected.length,

  selected_discounts:
    selectedDiscounts.length,

  max_score:
    maxScore,

  budget:
    budget,

  subject_count:
    subjectCount,

  ranking: selected.map(t => ({

    school:
      t.school,

    tariff:
      t.tariff,

    estimated_price:
      t.estimated_monthly_price,

    price_priority:
      t.price_priority,

    budget_difference:
      t.estimated_budget_difference,

    score:
      t.score,

    max_score:
      t.max_score,

    category:
      t.category,

    matches:
      t.soft_matches,

    mismatches:
      t.soft_mismatches,

    unknown:
      t.soft_unknown

  }))

};

// ========================================
// 11. ПЕРЕДАЁМ РЕЗУЛЬТАТ В COMPACT DATA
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

      selected_candidates:
        selected,

      discounts:
        selectedDiscounts,

      ranking_stats:
        rankingStats

    }

  }

];
