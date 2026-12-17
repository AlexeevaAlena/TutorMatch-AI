// ========================================
// TUTORMATCH AI — REPORT
// Оформление ответа искусственного интеллекта
// ========================================

// 1. Получаем ответ ИИ

const input = $input.first().json;

const report = input.text ?? input.output;

if (
  typeof report !== "string" ||
  !report.trim()
) {
  throw new Error(
    "Basic LLM Chain не вернул текст отчёта."
  );
}

// 2. Получаем данные анкеты

const prepared = $("Prepare").first().json;

const questionnaire = prepared.questionnaire;
const servicePrice = prepared.service_price;

// 3. Защита HTML от вставки стороннего кода

function escapeHtml(value) {

  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

}

// 4. Оформление текста

function inlineFormat(value) {

  return escapeHtml(value)
    .replace(
      /\*\*(.+?)\*\*/g,
      "<strong>$1</strong>"
    )
    .replace(
      /`([^`]+)`/g,
      "<code>$1</code>"
    );

}

// 5. Преобразование Markdown в HTML

function markdownToHtml(markdown) {

  const lines = markdown
    .replace(/\r\n/g, "\n")
    .split("\n");

  let result = "";
  let tableOpen = false;
  let listType = null;

  function closeList() {

    if (listType) {

      result += `</${listType}>`;
      listType = null;

    }

  }

  function closeTable() {

    if (tableOpen) {

      result += "</tbody></table></div>";
      tableOpen = false;

    }

  }

  for (const rawLine of lines) {

    const line = rawLine.trim();

    // Таблицы

    if (
      line.startsWith("|") &&
      line.endsWith("|")
    ) {

      closeList();

      const cells = line
        .slice(1, -1)
        .split("|")
        .map(cell => cell.trim());

      const separator = cells.every(
        cell => /^:?-{3,}:?$/.test(cell)
      );

      if (separator) continue;

      if (!tableOpen) {

        result +=
          '<div style="overflow-x:auto;">';

        result +=
          '<table style="width:100%;border-collapse:collapse;font-size:14px;">';

        result += "<thead><tr>";

        for (const cell of cells) {

          result +=
            '<th style="background:#e8eef5;padding:12px;border:1px solid #d5dce5;text-align:left;">' +
            inlineFormat(cell) +
            "</th>";

        }

        result += "</tr></thead><tbody>";

        tableOpen = true;

      } else {

        result += "<tr>";

        for (const cell of cells) {

          result +=
            '<td style="padding:10px;border:1px solid #d5dce5;vertical-align:top;">' +
            inlineFormat(cell) +
            "</td>";

        }

        result += "</tr>";

      }

      continue;

    }

    closeTable();

    // Пустая строка

    if (!line) {

      closeList();
      continue;

    }

    // Заголовки

    const heading = line.match(
      /^(#{1,6})\s+(.+)$/
    );

    if (heading) {

      closeList();

      result +=
        '<h2 style="font-size:21px;color:#183b56;margin-top:30px;border-bottom:1px solid #dce5ed;padding-bottom:8px;">' +
        inlineFormat(heading[2]) +
        "</h2>";

      continue;

    }

    // Маркированные списки

    if (/^[-*]\s+/.test(line)) {

      if (listType !== "ul") {

        closeList();
        result += "<ul>";
        listType = "ul";

      }

      result +=
        '<li style="margin-bottom:7px;">' +
        inlineFormat(
          line.replace(/^[-*]\s+/, "")
        ) +
        "</li>";

      continue;

    }

    // Нумерованные списки

    if (/^\d+\.\s+/.test(line)) {

      if (listType !== "ol") {

        closeList();
        result += "<ol>";
        listType = "ol";

      }

      result +=
        '<li style="margin-bottom:7px;">' +
        inlineFormat(
          line.replace(/^\d+\.\s+/, "")
        ) +
        "</li>";

      continue;

    }

    closeList();

    // Разделители

    if (/^---+$/.test(line)) {

      result +=
        '<hr style="border:0;border-top:1px solid #dce5ed;margin:24px 0;">';

      continue;

    }

    // Обычные абзацы

    result +=
      '<p style="margin:10px 0;">' +
      inlineFormat(line) +
      "</p>";

  }

  closeList();
  closeTable();

  return result;

}

// 6. Формируем HTML-отчёт

const subjects = (
  questionnaire["предметы"] || []
).join(", ");

const html = `

<div style="
  max-width:1000px;
  margin:20px auto;
  padding:24px;
  font-family:Arial,sans-serif;
  color:#243447;
  line-height:1.6;
  text-align:left;
  overflow-wrap:anywhere;
">

  <div style="
    background:#183b56;
    color:white;
    padding:28px;
    border-radius:14px;
    margin-bottom:24px;
  ">

    <h1 style="
      margin:0;
      font-size:30px;
      color:white;
    ">
      TutorMatch AI
    </h1>

    <p style="
      margin:8px 0 0;
      font-size:17px;
      color:white;
    ">
      Персональный подбор онлайн-школ
    </p>

  </div>

  <div style="
    background:#f1f5f9;
    border:1px solid #dce5ed;
    border-radius:12px;
    padding:20px;
    margin-bottom:24px;
  ">

    <h2 style="
      margin-top:0;
      font-size:20px;
      color:#183b56;
    ">
      Параметры вашей анкеты
    </h2>

    <p>
      <strong>Класс:</strong>
      ${escapeHtml(questionnaire["класс"])}
    </p>

    <p>
      <strong>Экзамен:</strong>
      ${escapeHtml(questionnaire["экзамен"])}
    </p>

    <p>
      <strong>Предметы:</strong>
      ${escapeHtml(subjects)}
    </p>

    <p>
      <strong>Целевой балл:</strong>
      ${escapeHtml(questionnaire["целевой балл"])}
    </p>

    <p>
      <strong>Бюджет на обучение:</strong>
      ${escapeHtml(questionnaire["бюджет ₽/мес"])}
      ₽/мес
    </p>

    <p>
      <strong>Формат:</strong>
      ${escapeHtml(questionnaire["формат"])}
    </p>

    <p>
      <strong>Поддержка:</strong>
      ${escapeHtml(questionnaire["поддержка"])}
    </p>

    <p>
      <strong>Стоимость подбора:</strong>
      ${escapeHtml(servicePrice)} ₽
      (демонстрационная оплата)
    </p>

  </div>

  <div>

    ${markdownToHtml(report)}

  </div>

  <div style="
    background:#f1f5f9;
    border-radius:10px;
    padding:18px;
    margin-top:30px;
    font-size:14px;
  ">

    <strong>Важно:</strong>

    ИИ не диагностирует знания
    и не гарантирует баллы.
    Цены и условия — на дату проверки;
    перед оплатой сверьте их
    на сайте школы.

  </div>

  <div style="
    text-align:center;
    color:#64748b;
    font-size:12px;
    margin-top:24px;
  ">

    TutorMatch AI — демонстрационная версия MVP

  </div>

</div>

`;

// ========================================
// УЛУЧШЕННОЕ ОФОРМЛЕНИЕ ТАБЛИЦ
// TUTORMATCH AI
// ========================================

let tableRowIndex = 0;

const improvedHtml = html

  // Контейнер с горизонтальной прокруткой

  .replace(/<table\b[^>]*>/gi, () => {

    tableRowIndex = 0;

    return `
      <div style="
        width:100%;
        max-width:100%;
        overflow-x:auto;
        margin:20px 0;
        border:1px solid #d5dee8;
        border-radius:10px;
      ">
      <table style="
        width:100%;
        min-width:1250px;
        border-collapse:collapse;
        table-layout:auto;
        font-family:Arial,sans-serif;
        font-size:14px;
        line-height:1.6;
        color:#243746;
      ">
    `;

  })

  // Закрытие контейнера

  .replace(
    /<\/table>/gi,
    "</table></div>"
  )

  // Заголовки столбцов

  .replace(/<th\b[^>]*>/gi, `
    <th style="
      background:#183b56;
      color:#ffffff;
      padding:14px 16px;
      min-width:110px;
      text-align:left;
      vertical-align:top;
      font-weight:600;
      white-space:normal;
      word-break:normal;
      overflow-wrap:normal;
      border:1px solid #d5dee8;
    ">
  `)

  // Ячейки таблицы

  .replace(/<td\b[^>]*>/gi, `
    <td style="
      padding:14px 16px;
      min-width:110px;
      text-align:left;
      vertical-align:top;
      white-space:normal;
      word-break:normal;
      overflow-wrap:normal;
      border:1px solid #d5dee8;
    ">
  `)

  // Чередование цвета строк

  .replace(/<tr\b[^>]*>/gi, () => {

    const background =
      tableRowIndex++ % 2 === 0
        ? "#ffffff"
        : "#f1f5f9";

    return `<tr style="
      background:${background};
    ">`;

  });

// 7. Передаём готовый результат

return [
  {
    json: {

      questionnaire: questionnaire,

      service_price: servicePrice,

      payment_status: "demo_confirmed",

      report_status: "ready",

      report: report,

      html: improvedHtml

    }
  }
];
