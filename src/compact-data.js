// ========================================
// TUTORMATCH AI — COMPACT DATA v2.0
// Подготовка компактной базы для Groq
// ========================================

const input = $input.first().json;

const q = input.questionnaire;

const candidates = input.selected_candidates;

if (!q || !Array.isArray(candidates)) {

  throw new Error(
    "Не получены данные Rank Candidates."
  );

}

// ========================================
// 1. УДАЛЯЕМ ПУСТЫЕ ПОЛЯ
// ========================================

function clean(obj) {

  return Object.fromEntries(

    Object.entries(obj).filter(

      ([key, value]) =>

        value !== null &&

        value !== undefined &&

        value !== ""

    )

  );

}

// ========================================
// 2. ФОРМИРУЕМ КАРТОЧКИ ШКОЛ
// ========================================

const schools = candidates.map(t =>

  clean({

    школа: t.school,

    тариф: t.tariff,

    категория: t.category,

    класс_от: t.class_from,

    класс_до: t.class_to,

    экзамен: t.exam,

    предметы: t.subject_field,

    упомянутые_предметы: t.mentioned_subjects,

    предметы_уточнить: t.subjects_to_verify,

    формат: t.format,

    поддержка: t.support,

    цена_мес: t.monthly_price_raw,

    цена_период: t.full_price_raw,

    месяцев: t.months,

    базис: t.price_basis,

    расчет_мес: t.monthly_for_comparison,

    бюджет: t.budget_status,

    // Результат программной проверки

    проверка_бюджета: t.budget_check,

    // Предварительная оценка Rank Candidates

    ориентировочная_цена:
      t.estimated_monthly_price,

    условия_оплаты: t.payment_status,

    группа: t.group_size,

    расписание: t.schedule,

    описание: t.description,

    сайт: t.website,

    пробное: t.trial_lesson,

    комментарий: t.school_comment,

    дата: t.checked_at,

    статус: t.data_status,

    дата_школы: t.school_checked_at,

    статус_школы: t.school_data_status,

    строка_Excel: t.excel_row,

    совпадения: t.soft_matches,

    несоответствия: t.soft_mismatches,

    уточнить: t.soft_unknown

  })

);

// ========================================
// 3. ФОРМИРУЕМ ИНФОРМАЦИЮ О СКИДКАХ
// ========================================

const discounts = (input.discounts || [])

  .map(d =>

    clean({

      школа: d["Школа"],

      тип: d["Тип скидки"],

      условие: d["Условие (текстом)"],

      тариф:
        d["Применяется к тарифу («Все» или название)"],

      действует_до: d["Действует до"],

      источник: d["Источник"],

      дата: d["Дата проверки"],

      статус: d["Статус данных"],

      комментарий:
        d["Комментарий (как сочетается с другими скидками)"]

    })

  );

// ========================================
// 4. ПОДГОТАВЛИВАЕМ БАЗУ ДЛЯ ИИ
// ========================================

const compactDatabase = {

  пояснение:

    "Предварительно отобранные варианты. " +

    "Проверка бюджета рассчитана программно. " +

    "within_budget — стоимость укладывается в бюджет. " +

    "above_budget — стоимость выше бюджета. " +

    "unknown — недостаточно данных. " +

    "Соответствие бюджету не означает полного " +

    "соответствия анкете. " +

    "Ориентировочная цена не является " +

    "подтвержденной стоимостью. " +

    "Для пакетных тарифов сравнивай цену всего пакета. " +

    "Отдельная цена одного предмета не требуется. " +

    "Проверяй наличие запрошенных предметов. " +

    "Не применяй скидки автоматически. " +

    "Не выдавай альтернативы за точные совпадения. " +

    "Не придумывай отсутствующие сведения.",

  школы: schools,

  скидки: discounts

};

// ========================================
// 5. СТАТИСТИКА
// ========================================

const chars = JSON.stringify(
  compactDatabase
).length;

const compactStats = {

  schools_count: schools.length,

  tariffs_count: candidates.length,

  discounts_count: discounts.length,

  after_chars: chars,

  within_budget_count:

    candidates.filter(t =>

      t.budget_check?.status === "within_budget"

    ).length,

  above_budget_count:

    candidates.filter(t =>

      t.budget_check?.status === "above_budget"

    ).length,

  unknown_budget_count:

    candidates.filter(t =>

      !t.budget_check ||

      t.budget_check.status === "unknown"

    ).length

};

// ========================================
// 6. ПЕРЕДАЁМ ДАННЫЕ В BASIC LLM CHAIN
// ========================================

return [

  {

    json: {

      questionnaire: q,

      service_price: input.service_price,

      payment_status: input.payment_status,

      compact_database: compactDatabase,

      compact_stats: compactStats

    }

  }

];
