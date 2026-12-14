// Telegram-бот магазина (проект translaterbot): отвечает на вопросы о товарах и ценах.
const BOT_URL = 'https://t.me/transLater_ruengkz_bot'

/** Ссылка на бота; с id товара бот сразу откроет его карточку. */
export const botUrl = (productId = 'shop') => `${BOT_URL}?start=${productId}`
