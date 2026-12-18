export type LegalDocId = 'privacy' | 'terms';

/** `body` is a list of paragraphs. A paragraph starting with "• " is shown as a list item. */
export interface LegalSection { title: string; body: string[] }
export interface LegalDoc { title: string; updated: string; note: string; sections: LegalSection[] }

// These texts describe what the app really does. When behaviour changes (a new service receives data,
// accounts can be deleted from the app, …), change them too: legal.test.ts checks the third parties.
export const LEGAL: Record<LegalDocId, Record<'ru' | 'en', LegalDoc>> = {
  privacy: {
    ru: {
      title: 'Политика конфиденциальности',
      updated: 'Обновлено 18 декабря 2026',
      note: 'Это черновик для демонстрационной версии AutoHelp KG. Он описывает, как приложение работает сейчас, и не заменяет консультацию юриста.',
      sections: [
        { title: 'Что это за сервис', body: [
          'AutoHelp KG — демонстрационный прототип сервиса помощи на дороге в Бишкеке: эвакуатор, прикурить аккумулятор, замена колеса, доставка топлива, выездной механик.',
          'Исполнители, их ответы и цены в приложении смоделированы. Настоящие SMS не отправляются.',
        ] },
        { title: 'Какие данные мы обрабатываем', body: [
          '• Телефон, имя и автомобиль (у исполнителя ещё и список услуг): нужны для входа и профиля.',
          '• Заказы: услуга, адреса подачи и назначения с координатами, описание проблемы, цена, статус, оценка.',
          '• Избранные исполнители.',
          '• Геопозиция: только если вы нажали «Использовать моё местоположение».',
          '• Фото проблемы: остаётся в вашем браузере и никуда не загружается.',
          '• Настройки (язык, тема) и служебные данные, без которых сайт не работает.',
        ] },
        { title: 'Где хранятся данные', body: [
          'Профиль, заказы и избранное хранятся в облачной базе Supabase. Доступ к строкам ограничен правилами базы: каждый пользователь видит только свои данные. При выходе из аккаунта копия данных на устройстве стирается.',
          'Язык, тема и отметка о прочитанной подсказке хранятся только в вашем браузере (localStorage). Если приложение запущено без подключения к базе (например, при разработке), всё хранится только в браузере.',
        ] },
        { title: 'Какие сервисы получают данные', body: [
          '• Vercel (хостинг): технические журналы запросов, включая IP-адрес. Через его функцию проходит поиск адресов.',
          '• OpenFreeMap и OpenStreetMap: плитки карты. По запросам плиток видно, какую область города вы смотрите.',
          '• Сервер маршрутов OSRM: начало и конец маршрута, координаты округлены примерно до 110 м.',
          '• Поиск адресов Photon: текст запроса и центр карты с точностью около 1 км. Запрос идёт с нашего сервера, ваш IP-адрес до Photon не доходит.',
          '• Google Fonts: загрузка шрифта, при этом Google получает ваш IP-адрес.',
          '• Supabase: база данных и вход (профиль, заказы, избранное).',
          '• Поставщик SMS: номер телефона для отправки кода, если он подключён.',
          '• Telegram: если вы напишете в поддержку, действуют правила Telegram.',
        ] },
        { title: 'Геопозиция', body: [
          'Точное положение используется на вашем устройстве, чтобы показать место подачи. Маршрутизатору оно передаётся с точностью до 110 м, службе поиска адресов с точностью до 1 км. Мы не отслеживаем ваше положение в фоне.',
        ] },
        { title: 'Чего мы не делаем', body: ['Мы не продаём данные, не показываем рекламу и не подключали аналитику или трекеры.'] },
        { title: 'Сколько хранятся данные', body: [
          'Пока вы не попросите удалить аккаунт. Демо-аккаунты создаются без телефона и могут быть удалены без предупреждения. Историю заказов можно очистить в Настройках.',
        ] },
        { title: 'Ваши права', body: [
          'Вы можете изменить имя и автомобиль в Профиле, очистить историю заказов в Настройках и попросить удалить аккаунт и все связанные данные через поддержку.',
        ] },
        { title: 'Безопасность', body: [
          'Соединение шифруется (HTTPS). Данные в облаке защищены правилами доступа на уровне строк. Никакая система не даёт абсолютной гарантии.',
        ] },
        { title: 'Возраст', body: ['Сервис не предназначен для лиц младше 18 лет.'] },
        { title: 'Изменения и контакты', body: [
          'Мы можем обновлять эту политику, дата последнего обновления указана вверху. Вопросы и просьбы об удалении данных: Telegram-бот поддержки @RoadHelpSupport_bot.',
        ] },
      ],
    },
    en: {
      title: 'Privacy Policy',
      updated: 'Updated 18 December 2026',
      note: 'This is a draft for the demo version of AutoHelp KG. It describes how the app works today and is not a substitute for legal advice.',
      sections: [
        { title: 'What this service is', body: [
          'AutoHelp KG is a demo prototype of a roadside assistance service for Bishkek: tow truck, battery jump start, tire change, fuel delivery, mobile mechanic.',
          'The helpers, their replies and their prices in the app are simulated. No real SMS messages are sent.',
        ] },
        { title: 'What data we process', body: [
          '• Phone number, name and car (and a helper’s list of services): needed to sign in and for the profile.',
          '• Orders: the service, pickup and destination addresses with coordinates, the problem description, price, status and rating.',
          '• Favourite helpers.',
          '• Location: only if you tap “Use my location”.',
          '• The photo of the problem: it stays in your browser and is not uploaded anywhere.',
          '• Settings (language, theme) and technical data the site needs to work.',
        ] },
        { title: 'Where data is stored', body: [
          'The profile, orders and favourites are stored in a Supabase cloud database. Row access rules make sure each user can only see their own data. When you sign out, the copy on your device is erased.',
          'Language, theme and the “hint already read” mark are stored only in your browser (localStorage). If the app runs without a database connection (for example during development), everything is stored only in the browser.',
        ] },
        { title: 'Which services receive data', body: [
          '• Vercel (hosting): technical request logs, including the IP address. Address search goes through its function.',
          '• OpenFreeMap and OpenStreetMap: map tiles. Tile requests reveal which area of the city you are looking at.',
          '• The OSRM routing server: the start and end of a route, with coordinates rounded to about 110 m.',
          '• Photon address search: the search text and the map centre to about 1 km. The request is made from our server, so your IP address does not reach Photon.',
          '• Google Fonts: loading the font, during which Google receives your IP address.',
          '• Supabase: the database and sign-in (profile, orders, favourites).',
          '• The SMS provider: the phone number, to send the code, if one is connected.',
          '• Telegram: if you write to support, Telegram’s own rules apply.',
        ] },
        { title: 'Location', body: [
          'Your exact position is used on your device to show the pickup place. It is passed to the routing server to about 110 m and to the address search to about 1 km. We do not track your position in the background.',
        ] },
        { title: 'What we do not do', body: ['We do not sell data, show ads, or use analytics or trackers.'] },
        { title: 'How long data is kept', body: [
          'Until you ask for the account to be deleted. Demo accounts are created without a phone number and may be deleted without notice. You can clear your order history in Settings.',
        ] },
        { title: 'Your rights', body: [
          'You can change your name and car in the Profile, clear the order history in Settings, and ask support to delete your account and all related data.',
        ] },
        { title: 'Security', body: [
          'The connection is encrypted (HTTPS). Data in the cloud is protected by row level access rules. No system offers an absolute guarantee.',
        ] },
        { title: 'Age', body: ['The service is not intended for people under 18.'] },
        { title: 'Changes and contact', body: [
          'We may update this policy; the date of the last update is shown at the top. Questions and data deletion requests: the Telegram support bot @RoadHelpSupport_bot.',
        ] },
      ],
    },
  },

  terms: {
    ru: {
      title: 'Условия использования',
      updated: 'Обновлено 18 декабря 2026',
      note: 'Это черновик для демонстрационной версии AutoHelp KG и не заменяет консультацию юриста.',
      sections: [
        { title: 'О сервисе', body: [
          'AutoHelp KG — демонстрационный прототип. Он показывает, как мог бы работать сервис помощи на дороге в Бишкеке.',
          'Сейчас приложение само не оказывает услуг эвакуации и ремонта. Исполнители, их имена, рейтинги, цены, время подъезда и ответы в чате смоделированы. Заказ в приложении не приводит к реальному выезду помощи.',
        ] },
        { title: 'Экстренные ситуации', body: [
          'Если есть пострадавшие или угроза жизни, сначала звоните 112. Не используйте приложение как единственный способ вызвать помощь.',
        ] },
        { title: 'Аккаунт', body: [
          'Вход выполняется по номеру телефона или как демо-пользователь. Вы отвечаете за достоверность введённых данных и за действия под своим аккаунтом.',
        ] },
        { title: 'Заказы и цены', body: [
          'Клиент называет цену, исполнители могут предложить свою, дальше возможен торг. Цены и время в приложении ориентировочные и не являются публичной офертой. Приложение не принимает платежи: предполагается оплата наличными напрямую исполнителю.',
        ] },
        { title: 'Правила поведения', body: [
          '• Не создавайте ложные вызовы и не вводите чужие данные.',
          '• Не пытайтесь нарушить работу сервиса, получить доступ к чужим данным или перегружать его запросами.',
          '• Не используйте сервис для незаконных целей.',
        ] },
        { title: 'Карты и данные третьих сторон', body: [
          'Карта и поиск адресов основаны на данных OpenStreetMap (© участники OpenStreetMap). Их точность не гарантируется. Расстояния и время подъезда оценочные.',
        ] },
        { title: 'Ограничение ответственности', body: [
          'Сервис предоставляется «как есть» без гарантий доступности и безошибочной работы. В пределах, допускаемых законом, разработчики не отвечают за убытки, связанные с использованием демонстрационной версии.',
        ] },
        { title: 'Изменения и прекращение доступа', body: [
          'Условия могут меняться, актуальная версия опубликована здесь. Мы можем ограничить доступ пользователю, который нарушает эти условия.',
        ] },
        { title: 'Контакты', body: ['Вопросы: Telegram-бот поддержки @RoadHelpSupport_bot.'] },
      ],
    },
    en: {
      title: 'Terms of Use',
      updated: 'Updated 18 December 2026',
      note: 'This is a draft for the demo version of AutoHelp KG and is not a substitute for legal advice.',
      sections: [
        { title: 'About the service', body: [
          'AutoHelp KG is a demo prototype. It shows how a roadside assistance service for Bishkek could work.',
          'Today the app does not provide towing or repair services itself. The helpers, their names, ratings, prices, arrival times and chat replies are simulated. An order in the app does not send real help.',
        ] },
        { title: 'Emergencies', body: [
          'If anyone is hurt or in danger, call 112 first. Do not rely on the app as your only way to call for help.',
        ] },
        { title: 'Account', body: [
          'You sign in with a phone number or as a demo user. You are responsible for the accuracy of the details you enter and for what is done under your account.',
        ] },
        { title: 'Orders and prices', body: [
          'The customer names a price, helpers may answer with their own, and you can haggle. Prices and times in the app are indicative and are not a public offer. The app does not take payments: payment is meant to be in cash directly to the helper.',
        ] },
        { title: 'Rules of conduct', body: [
          '• Do not make false calls or enter someone else’s details.',
          '• Do not try to disrupt the service, reach other people’s data or overload it with requests.',
          '• Do not use the service for unlawful purposes.',
        ] },
        { title: 'Maps and third-party data', body: [
          'The map and address search are based on OpenStreetMap data (© OpenStreetMap contributors). Its accuracy is not guaranteed. Distances and arrival times are estimates.',
        ] },
        { title: 'Limitation of liability', body: [
          'The service is provided “as is”, with no guarantee of availability or of being error-free. To the extent the law allows, the developers are not liable for losses arising from the use of the demo version.',
        ] },
        { title: 'Changes and ending access', body: [
          'These terms may change; the current version is published here. We may restrict access for a user who breaks them.',
        ] },
        { title: 'Contact', body: ['Questions: the Telegram support bot @RoadHelpSupport_bot.'] },
      ],
    },
  },
};
