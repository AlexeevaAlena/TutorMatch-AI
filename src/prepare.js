const input = $input.first().json;

// Получаем класс и тип экзамена
const grade = String(input['Класс']).trim();
const exam = String(input['Экзамен']).trim();

// Преобразуем строку предметов в массив
const subjects = [
  ...new Set(
    String(input['Предметы'] ?? '')
      .split(/[,;\n]+/)
      .map(s => s.trim().toLowerCase())
      .filter(Boolean)
  )
];

// Проверяем количество предметов
const count = subjects.length;

if (count < 1 || count > 3) {
  throw new Error(
    'Необходимо указать от 1 до 3 предметов.'
  );
}

// Проверяем соответствие класса и экзамена
if (
  !(
    (grade === '9' && exam === 'ОГЭ') ||
    (grade === '11' && exam === 'ЕГЭ')
  )
) {
  throw new Error(
    'Класс не соответствует типу экзамена.'
  );
}

// Проверяем бюджет на обучение
const budget = Number(input['Бюджет']);

if (!Number.isFinite(budget) || budget <= 0) {
  throw new Error(
    'Бюджет должен быть положительным числом.'
  );
}

// Стоимость услуги TutorMatch AI
const prices = {
  1: 600,
  2: 850,
  3: 1000
};

// Формируем структурированную анкету
const questionnaire = {
  'класс': grade,
  'экзамен': exam,
  'предметы': subjects,
  'число предметов': count,
  'уровень со слов родителя': input['Уровень'],
  'целевой балл': input['Целевой балл'],
  'бюджет ₽/мес': budget,
  'формат': input['Формат'],
  'поддержка': input['Поддержка'],
  'оплата': input['Оплата'],
  'расписание': input['Расписание']
};

// Передаём данные следующему блоку
return [
  {
    json: {
      questionnaire: questionnaire,
      service_price: prices[count]
    }
  }
];
