// Mafia QAV — обучение для новичков (добавлено 10.12.2026).
// 1) приветствие → 2) правила (слайды) → 3) одна партия в мафию с 5 ботами, каждый шаг объясняется →
// 4) правила с вечной блокировкой + галочка 18+. После этого отправляем серверу 'agree' (как старое окно согласия).
// Кому показывается: тем, кто ещё не принял правила, и тем, у кого 0 сыгранных партий (если обучение на этом устройстве ещё не пройдено).
// Вся партия идёт только в телефоне игрока: сервер, база и настоящие столы не затрагиваются, камера не нужна.
// Отключить: убрать строку <script src="tutorial.js…"> из index.html — тогда снова будет старое окно согласия.
(function () {
  'use strict';
  var DONE_KEY = 'mc_tut_done_';
  var active = false;

  // ---------------- Тексты: ru / hy / en ----------------
  var TX = {
    ru: {
      title: 'Обучение', me: 'Ты', next: 'Дальше', back: 'Назад', start: 'Начать обучение',
      welcomeT: 'Добро пожаловать в Mafia QAV!',
      welcomeP: 'Перед первой игрой — короткое обучение. Сначала расскажем правила, потом ты сыграешь одну партию в мафию с ботами. На каждом шаге объясним, что происходит и зачем.',
      welcomeTime: 'Займёт около 3–4 минут.',
      s1T: 'Суть игры',
      s1P: 'В городе прячется мафия. Мирные жители днём ищут её и выгоняют голосованием. Мафия ночью убивает по одному игроку.',
      s1W: 'Мирные побеждают, если выгонят всю мафию. Мафия побеждает, если её станет столько же, сколько мирных.',
      s2T: 'Роли',
      s3T: 'День и ночь',
      s3: ['<b>Ночь.</b> Город спит, камеры и микрофоны выключены. Мафия выбирает жертву, доктор лечит, шериф проверяет, дон ищет шерифа.',
        '<b>Утро.</b> Объявляют, кто погиб. Убитый говорит последнее слово.',
        '<b>Балаган.</b> 60 секунд говорят все сразу.',
        '<b>Речи.</b> По очереди, по 45 секунд. Микрофон открыт только у того, кто говорит.',
        '<b>Голосование.</b> Выгоняем того, кого считаем мафией. Выгнанный говорит последнее слово.',
        '<b>Ничья.</b> Игроки с равным числом голосов говорят оправдательные речи, потом переголосование. Если снова ничья — город решает: выгнать всех или оставить всех.'],
      s4T: 'Камеры и микрофон',
      s4: ['В лобби камеры выключены. Игра начинается от 4 игроков — тогда камеры включаются у всех.',
        'После балагана микрофон открыт только у того, чья очередь говорить. Остальные могут взять <b>выкрик</b> — 5 секунд вне очереди.',
        'Ночью говорить нельзя никому. Если мафий двое и больше, в первую ночь они около минуты видят друг друга по камерам и молча договариваются жестами.',
        'Если у игрока выключена камера, вместо чёрного экрана виден его аватар.'],
      role_civilian: 'Мирный житель', role_sheriff: 'Шериф', role_doctor: 'Доктор', role_mafia: 'Мафия', role_don: 'Дон',
      desc_civilian: 'Ночью спит. Днём слушает речи, ищет мафию и голосует. Играет за мирных.',
      desc_sheriff: 'Каждую ночь проверяет одного игрока: мафия он или нет. Играет за мирных.',
      desc_doctor: 'Каждую ночь лечит одного игрока. Если мафия стреляла в него — он выживает. Одного и того же нельзя лечить две ночи подряд.',
      desc_mafia: 'Ночью вместе с доном выбирает, кого убить. Днём притворяется мирным.',
      desc_don: 'Глава мафии. Убивает вместе с мафией, а ещё каждую ночь ищет шерифа.',
      ph_table: 'Стол', ph_roles: 'Раздача ролей', ph_zero: 'Договорная ночь', ph_free: 'Балаган', ph_speech: 'Речи', ph_vote: 'Голосование',
      ph_lastword: 'Последнее слово', ph_night: 'Ночь', ph_morning: 'Утро', ph_end: 'Итоги', dayN: 'День {n}',
      tableT: 'Твой стол',
      tableP: 'Это стол на 7 игроков: ты и 6 ботов. В настоящей игре в этих окошках — камеры игроков. Сейчас камера не нужна: это тренировка, без наград и рейтинга.',
      dealT: 'Раздача ролей', dealP: 'Каждый получает роль тайно. Свою роль видишь только ты — никому её не показывай.',
      yourRole: 'Твоя роль: {role}',
      goal_civ: 'Твоя цель — найти и выгнать всю мафию.',
      goal_maf: 'Твоя цель — убирать мирных, пока мафии не станет столько же, сколько их.',
      zeroT: 'Договорная ночь',
      zeroMaf: 'Ты в мафии. Твой напарник — {name}. В настоящей игре вы около минуты видите друг друга по камерам и молча договариваетесь жестами. Остальные спят и ничего не видят.',
      zeroCiv: 'Мафия сейчас знакомится друг с другом. Ты спишь: твоя камера выключена, ты никого не видишь.',
      freeT: 'Балаган', freeP: 'Свободное обсуждение: 60 секунд говорят все сразу. Здесь можно сразу высказать подозрения.',
      speechT: 'Речи по очереди', speechP: 'Теперь каждый говорит по очереди, 45 секунд. Микрофон открыт только у говорящего. Слушай внимательно: мафия часто путается и обвиняет случайных людей.',
      mySpeech: 'Твоя речь. В игре ты говоришь в микрофон, а здесь выбери фразу:',
      mySpeechOpts: ['Я мирный, давайте искать вместе.', 'Мне подозрителен {name}.', 'Пока слушаю, выводов нет.'],
      sheriffSpeech: 'Я шериф! {name} — мафия, проверил ночью.',
      sp_pass: 'Пас — закончить речь',
      voteT: 'Голосование', voteP: 'Голосуй против того, кого считаешь мафией. Кто наберёт больше всех голосов, покидает игру. Можно не голосовать ни за кого.',
      voteAsk: 'За кого голосуешь? Нажми на игрока или на кнопку.', voteSkip: 'Ни за кого', youVoted: 'Ты голосуешь против: {name}',
      votesRes: 'Итоги голосования',
      tieT: 'Ничья', tieP: 'Голоса разделились поровну. В настоящей игре игроки с ничьей говорят оправдательные речи, потом переголосование; при повторной ничьей город решает — выгнать всех или оставить. В обучении сегодня никто не уходит.',
      outLine: '{name} покидает игру.', noOut: 'Сегодня никто не покидает игру.',
      lastT: 'Последнее слово', lastP: 'Выбывший игрок говорит последнее слово — 20 секунд. Потом он только наблюдает и не может подсказывать. Показывать ли роль выбывших — решает создатель стола.',
      myLast: 'Твоё последнее слово:', myLastOpts: ['Удачи, мирные!', 'Ищите мафию среди тихих.', 'Вы ошиблись, город!'],
      roleWas: '{name} — {role}',
      nightT: 'Ночь', nightP: 'Город засыпает. Камеры и микрофоны выключены, говорить нельзя. Каждая роль тайно делает свой ход.',
      act_maf: 'Выбери, кого убить этой ночью. Напарник согласится с тобой — мафия должна выбрать одну цель.',
      sportNote: 'В спортивных правилах, если мафия выстрелит в разных игроков, будет промах.',
      act_don: 'Ты дон: теперь выбери, кого проверить на шерифа.',
      don_yes: '{name} — ШЕРИФ!', don_no: '{name} — не шериф.',
      act_doc: 'Выбери, кого лечить. Себя тоже можно. Нельзя лечить того, кого лечил прошлой ночью.',
      act_sher: 'Выбери, кого проверить.', sher_yes: '{name} — МАФИЯ!', sher_no: '{name} — мирный.',
      act_civ: 'Ты мирный житель — ночью у тебя нет хода. Ты спишь, а остальные роли делают свои ходы.',
      sleep: 'Город спит…', tapSkip: 'нажми, чтобы ускорить',
      morningT: 'Утро', killed: 'Этой ночью убит(а) {name}.', saved: 'Мафия стреляла, но доктор спас игрока! Этой ночью никто не погиб.', noKill: 'Этой ночью никто не погиб.',
      youDiedT: 'Ты выбыл(а)', youDiedP: 'Так бывает! Теперь ты наблюдатель: смотришь игру, но не говоришь и не подсказываешь. Досмотри партию до конца.',
      winCiv: 'Мирные победили!', winMaf: 'Мафия победила!', youWin: 'Твоя команда победила 🎉', youLose: 'В этот раз твоя команда проиграла.',
      endP: 'В настоящей игре за победу ты получаешь коины и рейтинг. Обучение пройдено — осталось прочитать правила.',
      toRules: 'К правилам',
      partner: 'мафия', checkedMaf: 'мафия!', checkedCiv: 'мирный', donSher: 'шериф!', donNot: 'не шериф',
      rulesT: 'Правила Mafia QAV',
      r_age: 'Играть можно только с 18 лет.',
      r_cam: 'Запрещено показывать на камере или включать 18+, неадекватные видеоролики и всё, что не соответствует нашим правилам.',
      r_talk: 'Запрещено общаться невежливо, оскорблять игроков, народ или веру.',
      r_game: 'Говори только в свою очередь, не подсказывай после выбывания, не угрожай и не спамь — за это предупреждения и бан.',
      ban: 'Вечная блокировка',
      banBox: '⛔ За 18+ или неадекватное видео на камере, грубость и оскорбления людей, народа или веры аккаунт блокируется навсегда.',
      agree: 'Мне есть 18 лет. Я прочитал(а) правила и согласен(на) с ними.',
      accept: 'Принимаю — начать играть', tick: 'Отметь галочку, чтобы продолжить',
      done: 'Добро пожаловать! Удачной игры 🎩',
      botFree: ['Всем привет! Давайте играть честно.', 'Кто-то здесь слишком тихий…', 'Я мирный, сразу говорю.', 'Слежу за всеми 👀', 'Мафия, сдавайтесь сами 😄'],
      botSpeech: ['Я мирный житель. Пока подозрений нет, слушаю остальных.', 'Мне не понравилось, как {name} вёл(а) себя на балагане.', 'Думаю, {name} что-то скрывает.', 'Мой кандидат — {name}.', '{name}, почему ты так спокоен(на)?'],
      botSheriff: 'Я шериф. Ночью проверил: {name} — мафия! Голосуем против.',
      botLast: ['Я был(а) мирным… Найдите их!', 'Ну что ж, удачи вам.', 'Город ошибся!', 'Присмотритесь к {name}.'],
      bots: ['Арам', 'Ани', 'Гор', 'Лилит', 'Давид', 'Мари'],
    },
    hy: {
      title: 'Ուսուցում', me: 'Դու', next: 'Հաջորդը', back: 'Հետ', start: 'Սկսել ուսուցումը',
      welcomeT: 'Բարի գալուստ Mafia QAV',
      welcomeP: 'Առաջին խաղից առաջ՝ կարճ ուսուցում։ Նախ կպատմենք կանոնները, հետո բոտերի հետ կխաղաս մեկ մաֆիա խաղ։ Ամեն քայլին կբացատրենք, թե ինչ է կատարվում և ինչի համար։',
      welcomeTime: 'Կտևի մոտ 3–4 րոպե։',
      s1T: 'Խաղի էությունը',
      s1P: 'Քաղաքում թաքնվում է մաֆիան։ Խաղաղ բնակիչները ցերեկը փնտրում են նրան և քվեարկությամբ հեռացնում։ Մաֆիան գիշերը սպանում է մեկ խաղացողի։',
      s1W: 'Խաղաղ բնակիչները հաղթում են, եթե հեռացնեն ամբողջ մաֆիային։ Մաֆիան հաղթում է, եթե իրենց թիվը հավասարվի խաղաղ բնակիչների թվին։',
      s2T: 'Դերեր',
      s3T: 'Օր և գիշեր',
      s3: ['<b>Գիշեր։</b> Քաղաքը քնած է, տեսախցիկներն ու խոսափողներն անջատված են։ Մաֆիան ընտրում է զոհին, բժիշկը բուժում է, շերիֆը ստուգում է, դոնը փնտրում է շերիֆին։',
        '<b>Առավոտ։</b> Հայտարարվում է, թե ով է զոհվել։ Սպանվածն ասում է վերջին խոսքը։',
        '<b>Ազատ քննարկում։</b> 60 վայրկյան բոլորը խոսում են միաժամանակ։',
        '<b>Ելույթներ։</b> Հերթով, 45-ական վայրկյան։ Խոսափողը բաց է միայն խոսողի մոտ։',
        '<b>Քվեարկություն։</b> Հեռացնում ենք նրան, ում մաֆիա ենք համարում։ Հեռացվածն ասում է վերջին խոսքը։',
        '<b>Ոչ-ոքի։</b> Հավասար ձայներ ստացածներն արդարացման ելույթ են ունենում, հետո՝ վերաքվեարկություն։ Եթե նորից ոչ-ոքի է, քաղաքը որոշում է՝ հեռացնել բոլորին, թե թողնել բոլորին։'],
      s4T: 'Տեսախցիկ և խոսափող',
      s4: ['Լոբբիում տեսախցիկներն անջատված են։ Խաղը սկսվում է 4 խաղացողից, և այդ ժամանակ բոլորի տեսախցիկները միանում են։',
        'Ազատ քննարկումից հետո խոսափողը բաց է միայն նրա մոտ, ում հերթն է։ Մյուսները կարող են վերցնել <b>բացականչություն</b>՝ 5 վայրկյան հերթից դուրս։',
        'Գիշերը ոչ ոք չի կարող խոսել։ Եթե մաֆիաները երկու և ավելի են, առաջին գիշերը նրանք մոտ մեկ րոպե տեսնում են միմյանց տեսախցիկով և լուռ, ժեստերով պայմանավորվում են։',
        'Եթե խաղացողի տեսախցիկն անջատված է, սև էկրանի փոխարեն երևում է նրա ավատարը։'],
      role_civilian: 'Խաղաղ բնակիչ', role_sheriff: 'Շերիֆ', role_doctor: 'Բժիշկ', role_mafia: 'Մաֆիա', role_don: 'Դոն',
      desc_civilian: 'Գիշերը քնում է։ Ցերեկը լսում է ելույթները, փնտրում մաֆիային և քվեարկում։ Խաղում է խաղաղ բնակիչների կողմում։',
      desc_sheriff: 'Ամեն գիշեր ստուգում է մեկ խաղացողի՝ մաֆիա է, թե ոչ։ Խաղում է խաղաղ բնակիչների կողմում։',
      desc_doctor: 'Ամեն գիշեր բուժում է մեկ խաղացողի։ Եթե մաֆիան կրակել է նրա վրա, նա ողջ է մնում։ Նույն մարդուն չի կարելի բուժել երկու գիշեր անընդմեջ։',
      desc_mafia: 'Գիշերը դոնի հետ ընտրում է, թե ում սպանել։ Ցերեկը ձևացնում է, թե խաղաղ բնակիչ է։',
      desc_don: 'Մաֆիայի ղեկավարը։ Սպանում է մաֆիայի հետ, իսկ ամեն գիշեր նաև փնտրում է շերիֆին։',
      ph_table: 'Սեղան', ph_roles: 'Դերերի բաժանում', ph_zero: 'Պայմանավորվելու գիշեր', ph_free: 'Ազատ քննարկում', ph_speech: 'Ելույթներ', ph_vote: 'Քվեարկություն',
      ph_lastword: 'Վերջին խոսք', ph_night: 'Գիշեր', ph_morning: 'Առավոտ', ph_end: 'Արդյունքներ', dayN: 'Օր {n}',
      tableT: 'Քո սեղանը',
      tableP: 'Սա 7 խաղացողի սեղան է՝ դու և 6 բոտ։ Իսկական խաղում այս պատուհաններում խաղացողների տեսախցիկներն են։ Հիմա տեսախցիկ պետք չէ․ սա մարզում է՝ առանց պարգևների և վարկանիշի։',
      dealT: 'Դերերի բաժանում', dealP: 'Յուրաքանչյուրը գաղտնի դեր է ստանում։ Քո դերը տեսնում ես միայն դու․ ոչ մեկին ցույց մի տուր։',
      yourRole: 'Քո դերը՝ {role}',
      goal_civ: 'Քո նպատակն է գտնել և հեռացնել ամբողջ մաֆիային։',
      goal_maf: 'Քո նպատակն է հեռացնել խաղաղ բնակիչներին, մինչև մաֆիան նրանց հետ հավասարվի։',
      zeroT: 'Պայմանավորվելու գիշեր',
      zeroMaf: 'Դու մաֆիայում ես։ Քո գործընկերը՝ {name}։ Իսկական խաղում մոտ մեկ րոպե դուք տեսնում եք միմյանց տեսախցիկով և լուռ, ժեստերով պայմանավորվում։ Մյուսները քնած են և ոչինչ չեն տեսնում։',
      zeroCiv: 'Մաֆիան հիմա ծանոթանում է իրար հետ։ Դու քնած ես․ քո տեսախցիկն անջատված է, և ոչ ոքի չես տեսնում։',
      freeT: 'Ազատ քննարկում', freeP: 'Ազատ քննարկում՝ 60 վայրկյան բոլորը խոսում են միաժամանակ։ Կարելի է անմիջապես հայտնել կասկածները։',
      speechT: 'Ելույթներ հերթով', speechP: 'Այժմ յուրաքանչյուրը հերթով խոսում է՝ 45 վայրկյան։ Խոսափողը բաց է միայն խոսողի մոտ։ Ուշադիր լսիր․ մաֆիան հաճախ շփոթվում է և մեղադրում պատահական մարդկանց։',
      mySpeech: 'Քո ելույթը։ Խաղում դու խոսում ես խոսափողով, իսկ այստեղ ընտրիր արտահայտություն․',
      mySpeechOpts: ['Ես խաղաղ բնակիչ եմ, եկեք միասին փնտրենք։', 'Ինձ կասկածելի է՝ {name}։', 'Դեռ լսում եմ, եզրակացություններ չունեմ։'],
      sheriffSpeech: 'Ես շերիֆն եմ։ Գիշերը ստուգեցի՝ {name} մաֆիա է։',
      sp_pass: 'Պաս՝ ավարտել ելույթը',
      voteT: 'Քվեարկություն', voteP: 'Քվեարկիր նրա դեմ, ում մաֆիա ես համարում։ Ով ամենաշատ ձայներն է հավաքում, դուրս է գալիս խաղից։ Կարելի է ոչ մեկի դեմ չքվեարկել։',
      voteAsk: 'Ո՞ւմ դեմ ես քվեարկում։ Սեղմիր խաղացողի կամ կոճակի վրա։', voteSkip: 'Ոչ մեկի', youVoted: 'Քո ձայնը՝ {name}',
      votesRes: 'Քվեարկության արդյունքները',
      tieT: 'Ոչ-ոքի', tieP: 'Ձայները հավասար բաժանվեցին։ Իսկական խաղում հավասար ձայներ ստացածներն արդարացման ելույթ են ունենում, հետո՝ վերաքվեարկություն, իսկ կրկին ոչ-ոքիի դեպքում քաղաքը որոշում է՝ հեռացնել բոլորին, թե թողնել։ Ուսուցման մեջ այսօր ոչ ոք դուրս չի գալիս։',
      outLine: '{name}՝ դուրս է գալիս խաղից։', noOut: 'Այսօր ոչ ոք դուրս չի գալիս խաղից։',
      lastT: 'Վերջին խոսք', lastP: 'Դուրս եկած խաղացողն ասում է վերջին խոսքը՝ 20 վայրկյան։ Հետո նա միայն դիտում է և չի կարող հուշել։ Դուրս եկածների դերը ցույց տալ, թե ոչ՝ որոշում է սեղանի ստեղծողը։',
      myLast: 'Քո վերջին խոսքը․', myLastOpts: ['Հաջողություն, խաղաղ բնակիչներ։', 'Մաֆիային փնտրեք լռողների մեջ։', 'Քաղաքը սխալվեց։'],
      roleWas: '{name}՝ {role}',
      nightT: 'Գիշեր', nightP: 'Քաղաքը քնում է։ Տեսախցիկներն ու խոսափողներն անջատված են, խոսել չի կարելի։ Յուրաքանչյուր դեր գաղտնի կատարում է իր քայլը։',
      act_maf: 'Ընտրիր, թե ում սպանել այս գիշեր։ Գործընկերդ կհամաձայնի քեզ հետ․ մաֆիան պետք է ընտրի մեկ թիրախ։',
      sportNote: 'Սպորտային կանոններով, եթե մաֆիաները կրակեն տարբեր խաղացողների վրա, կլինի վրիպում։',
      act_don: 'Դու դոնն ես․ հիմա ընտրիր, ում ստուգել շերիֆ լինելու համար։',
      don_yes: '{name}՝ ՇԵՐԻՖ է։', don_no: '{name}՝ շերիֆ չէ։',
      act_doc: 'Ընտրիր, ում բուժել։ Կարելի է նաև ինքդ քեզ։ Չի կարելի բուժել նրան, ում բուժել ես նախորդ գիշեր։',
      act_sher: 'Ընտրիր, ում ստուգել։', sher_yes: '{name}՝ ՄԱՖԻԱ է։', sher_no: '{name}՝ խաղաղ բնակիչ է։',
      act_civ: 'Դու խաղաղ բնակիչ ես․ գիշերը քայլ չունես։ Դու քնած ես, իսկ մյուս դերերը կատարում են իրենց քայլերը։',
      sleep: 'Քաղաքը քնած է…', tapSkip: 'սեղմիր՝ արագացնելու համար',
      morningT: 'Առավոտ', killed: 'Այս գիշեր սպանվել է՝ {name}։', saved: 'Մաֆիան կրակեց, բայց բժիշկը փրկեց խաղացողին։ Այս գիշեր ոչ ոք չի զոհվել։', noKill: 'Այս գիշեր ոչ ոք չի զոհվել։',
      youDiedT: 'Դու դուրս եկար', youDiedP: 'Այդպես լինում է։ Հիմա դու դիտորդ ես․ դիտում ես խաղը, բայց չես խոսում և չես հուշում։ Դիտիր խաղը մինչև վերջ։',
      winCiv: 'Խաղաղ բնակիչները հաղթեցին։', winMaf: 'Մաֆիան հաղթեց։', youWin: 'Քո թիմը հաղթեց 🎉', youLose: 'Այս անգամ քո թիմը պարտվեց։',
      endP: 'Իսկական խաղում հաղթանակի համար ստանում ես քոիններ և վարկանիշ։ Ուսուցումն ավարտված է․ մնաց կարդալ կանոնները։',
      toRules: 'Անցնել կանոններին',
      partner: 'մաֆիա', checkedMaf: 'մաֆիա', checkedCiv: 'խաղաղ', donSher: 'շերիֆ', donNot: 'շերիֆ չէ',
      rulesT: 'Mafia QAV-ի կանոնները',
      r_age: 'Խաղալ կարելի է միայն 18 տարեկանից։',
      r_cam: 'Արգելվում է տեսախցիկով ցույց տալ կամ միացնել 18+ բովանդակություն, անպատշաճ տեսանյութեր և այն ամենը, ինչը չի համապատասխանում մեր կանոններին։',
      r_talk: 'Արգելվում է անքաղաքավարի շփվել, վիրավորել խաղացողներին, ազգը կամ հավատքը։',
      r_game: 'Խոսիր միայն քո հերթին, դուրս գալուց հետո մի հուշիր, մի սպառնա և սպամ մի արա․ դրա համար տրվում են նախազգուշացումներ և արգելափակում։',
      ban: 'Ընդմիշտ արգելափակում',
      banBox: '⛔ Տեսախցիկով 18+ կամ անպատշաճ տեսանյութի, կոպտության և մարդկանց, ազգի կամ հավատքի վիրավորանքի համար հաշիվն արգելափակվում է ընդմիշտ։',
      agree: 'Ես 18 տարեկան եմ կամ ավելի։ Կարդացել եմ կանոնները և համաձայն եմ դրանց։',
      accept: 'Ընդունում եմ՝ սկսել խաղալ', tick: 'Շարունակելու համար նշիր վանդակը',
      done: 'Բարի գալուստ։ Հաջող խաղ 🎩',
      botFree: ['Բարև բոլորին։ Եկեք ազնիվ խաղանք։', 'Ինչ-որ մեկը չափազանց լուռ է…', 'Ես խաղաղ բնակիչ եմ, միանգամից ասեմ։', 'Բոլորին հետևում եմ 👀', 'Մաֆիա, ինքներդ հանձնվեք 😄'],
      botSpeech: ['Ես խաղաղ բնակիչ եմ։ Դեռ կասկածներ չունեմ, լսում եմ մյուսներին։', 'Ազատ քննարկման ժամանակ ինձ կասկածելի թվաց՝ {name}։', 'Կարծում եմ՝ {name} ինչ-որ բան է թաքցնում։', 'Իմ թեկնածուն՝ {name}։', '{name}, ինչո՞ւ ես այդքան հանգիստ։'],
      botSheriff: 'Ես շերիֆն եմ։ Գիշերը ստուգեցի՝ {name} մաֆիա է։ Քվեարկենք նրա դեմ։',
      botLast: ['Ես խաղաղ բնակիչ էի… Գտեք նրանց։', 'Դե ինչ, հաջողություն ձեզ։', 'Քաղաքը սխալվեց։', 'Ուշադրություն դարձրեք՝ {name}։'],
      bots: ['Արամ', 'Անի', 'Գոռ', 'Լիլիթ', 'Դավիթ', 'Մարի'],
    },
    en: {
      title: 'Tutorial', me: 'You', next: 'Next', back: 'Back', start: 'Start the tutorial',
      welcomeT: 'Welcome to Mafia QAV!',
      welcomeP: 'Before your first game, a short tutorial. First we explain the rules, then you play one game of Mafia with bots. At every step we explain what is happening and why.',
      welcomeTime: 'It takes about 3–4 minutes.',
      s1T: 'The idea', s1P: 'The Mafia is hiding in the town. During the day, civilians look for them and vote them out. At night, the Mafia kills one player.',
      s1W: 'Civilians win if they vote out the whole Mafia. The Mafia wins once there are as many of them as civilians.',
      s2T: 'Roles', s3T: 'Day and night',
      s3: ['<b>Night.</b> The town sleeps, cameras and mics are off. The Mafia picks a victim, the Doctor heals, the Sheriff checks, the Don hunts the Sheriff.',
        '<b>Morning.</b> Everyone learns who died. The victim says a last word.',
        '<b>Free talk.</b> For 60 seconds everyone talks at once.',
        '<b>Speeches.</b> One by one, 45 seconds each. Only the speaker\'s mic is on.',
        '<b>Voting.</b> We vote out the one we think is Mafia. They say a last word.',
        '<b>Tie.</b> Tied players give defense speeches, then there is a revote. If it\'s a tie again, the town decides: vote out all of them or keep all of them.'],
      s4T: 'Camera and mic',
      s4: ['Cameras are off in the lobby. A game starts with 4+ players — then everyone\'s camera turns on.',
        'After free talk, only the player whose turn it is has an open mic. Others can use a <b>shout</b> — 5 seconds out of turn.',
        'Nobody can talk at night. If there are 2+ Mafia, on the first night they see each other on camera for about a minute and agree silently with gestures.',
        'If a player\'s camera is off, you see their avatar instead of a black screen.'],
      role_civilian: 'Civilian', role_sheriff: 'Sheriff', role_doctor: 'Doctor', role_mafia: 'Mafia', role_don: 'Don',
      desc_civilian: 'Sleeps at night. During the day listens, looks for the Mafia and votes. Plays for the civilians.',
      desc_sheriff: 'Each night checks one player: Mafia or not. Plays for the civilians.',
      desc_doctor: 'Each night heals one player. If the Mafia shot them, they survive. Can\'t heal the same player two nights in a row.',
      desc_mafia: 'At night chooses a victim together with the Don. During the day pretends to be a civilian.',
      desc_don: 'Head of the Mafia. Kills with the Mafia and also hunts the Sheriff every night.',
      ph_table: 'Table', ph_roles: 'Roles', ph_zero: 'Meeting night', ph_free: 'Free talk', ph_speech: 'Speeches', ph_vote: 'Voting',
      ph_lastword: 'Last word', ph_night: 'Night', ph_morning: 'Morning', ph_end: 'Results', dayN: 'Day {n}',
      tableT: 'Your table', tableP: 'A table for 7: you and 6 bots. In a real game these tiles show players\' cameras. No camera needed now — this is practice, with no rewards or rating.',
      dealT: 'Dealing roles', dealP: 'Everyone gets a secret role. Only you see yours — don\'t show it to anyone.',
      yourRole: 'Your role: {role}', goal_civ: 'Your goal: find and vote out the whole Mafia.', goal_maf: 'Your goal: remove civilians until the Mafia equals them in number.',
      zeroT: 'Meeting night',
      zeroMaf: 'You are Mafia. Your partner is {name}. In a real game you see each other on camera for about a minute and agree silently with gestures. Everyone else sleeps and sees nothing.',
      zeroCiv: 'The Mafia is meeting each other now. You are asleep: your camera is off and you see no one.',
      freeT: 'Free talk', freeP: 'For 60 seconds everyone talks at once. You can share your suspicions right away.',
      speechT: 'Speeches', speechP: 'Now everyone speaks in turn, 45 seconds each. Only the speaker\'s mic is on. Listen closely: the Mafia often slips up and accuses random people.',
      mySpeech: 'Your speech. In a real game you talk into the mic — here, pick a phrase:',
      mySpeechOpts: ['I\'m a civilian, let\'s search together.', 'I suspect {name}.', 'Still listening, no conclusions yet.'],
      sheriffSpeech: 'I\'m the Sheriff! {name} is Mafia — I checked last night.',
      sp_pass: 'Pass — end my speech',
      voteT: 'Voting', voteP: 'Vote against the one you think is Mafia. Whoever gets the most votes leaves the game. You may also vote for no one.',
      voteAsk: 'Who do you vote against? Tap a player or a button.', voteSkip: 'No one', youVoted: 'You vote against: {name}', votesRes: 'Voting results',
      tieT: 'Tie', tieP: 'The votes split evenly. In a real game tied players give defense speeches, then a revote; if tied again, the town decides to vote out all or keep all. In the tutorial nobody leaves today.',
      outLine: '{name} leaves the game.', noOut: 'Nobody leaves the game today.',
      lastT: 'Last word', lastP: 'An eliminated player says a last word — 20 seconds. After that they only watch and can\'t give hints. Whether roles of eliminated players are shown is a table setting.',
      myLast: 'Your last word:', myLastOpts: ['Good luck, civilians!', 'Look for the Mafia among the quiet ones.', 'The town made a mistake!'],
      roleWas: '{name} — {role}',
      nightT: 'Night', nightP: 'The town falls asleep. Cameras and mics are off, nobody can talk. Each role secretly makes its move.',
      act_maf: 'Choose who to kill tonight. Your partner will agree — the Mafia must pick one target.',
      sportNote: 'Under sport rules, if the Mafia shoots different players, it\'s a miss.',
      act_don: 'You are the Don: now choose who to check for Sheriff.', don_yes: '{name} is the SHERIFF!', don_no: '{name} is not the Sheriff.',
      act_doc: 'Choose who to heal. You can heal yourself. You can\'t heal the one you healed last night.',
      act_sher: 'Choose who to check.', sher_yes: '{name} is MAFIA!', sher_no: '{name} is a civilian.',
      act_civ: 'You are a civilian — no night move. You sleep while other roles make their moves.',
      sleep: 'The town is asleep…', tapSkip: 'tap to speed up',
      morningT: 'Morning', killed: '{name} was killed tonight.', saved: 'The Mafia shot, but the Doctor saved the player! Nobody died tonight.', noKill: 'Nobody died tonight.',
      youDiedT: 'You\'re out', youDiedP: 'It happens! Now you are a spectator: you watch, but don\'t talk or give hints. Watch the game to the end.',
      winCiv: 'Civilians win!', winMaf: 'Mafia wins!', youWin: 'Your team won 🎉', youLose: 'Your team lost this time.',
      endP: 'In a real game a win gives you coins and rating. Tutorial complete — now read the rules.',
      toRules: 'To the rules',
      partner: 'mafia', checkedMaf: 'mafia!', checkedCiv: 'civilian', donSher: 'sheriff!', donNot: 'not sheriff',
      rulesT: 'Mafia QAV rules',
      r_age: 'You must be 18 or older to play.',
      r_cam: 'It is forbidden to show or play 18+ content, inappropriate videos or anything else that breaks our rules on camera.',
      r_talk: 'It is forbidden to be rude or to insult players, a nation or a faith.',
      r_game: 'Talk only on your turn, don\'t give hints after you\'re out, no threats and no spam — these lead to warnings and bans.',
      ban: 'Permanent ban',
      banBox: '⛔ 18+ or inappropriate video on camera, rudeness, or insulting people, a nation or a faith gets your account banned forever.',
      agree: 'I am 18 or older. I have read the rules and I agree to them.',
      accept: 'I accept — start playing', tick: 'Tick the box to continue',
      done: 'Welcome! Have a good game 🎩',
      botFree: ['Hi all! Let\'s play fair.', 'Someone here is too quiet…', 'I\'m a civilian, saying it right away.', 'Watching everyone 👀', 'Mafia, just give up 😄'],
      botSpeech: ['I\'m a civilian. No suspicions yet, listening to others.', 'I didn\'t like how {name} acted in free talk.', 'I think {name} is hiding something.', 'My candidate is {name}.', '{name}, why so calm?'],
      botSheriff: 'I\'m the Sheriff. I checked last night: {name} is Mafia! Vote them out.',
      botLast: ['I was a civilian… Find them!', 'Well, good luck to you.', 'The town got it wrong!', 'Keep an eye on {name}.'],
      bots: ['Aram', 'Ani', 'Gor', 'Lilit', 'Davit', 'Mari'],
    },
  };
  function lg() { var l = window.LANG; return TX[l] ? l : 'ru'; }
  function L(k, v) {
    var s = TX[lg()][k]; if (s == null) s = TX.ru[k];
    if (typeof s === 'string' && v) s = s.replace(/\{(\w+)\}/g, function (_, x) { return v[x] != null ? v[x] : ''; });
    return s;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  var isMaf = function (r) { return r === 'mafia' || r === 'don'; };
  var ROLES = ['civilian', 'sheriff', 'doctor', 'mafia', 'don'];

  // ---------------- Стили ----------------
  var CSS = '#tut{position:fixed;inset:0;z-index:2500;color:var(--text,#f3f4fb);background:radial-gradient(circle at 50% 0%,#1a2347,#070b1a 70%);display:flex;flex-direction:column;padding:calc(10px + env(safe-area-inset-top,0px)) 12px calc(12px + env(safe-area-inset-bottom,0px));overflow:hidden;transition:background .6s}' +
    '#tut.tt-night{background:radial-gradient(circle at 50% 0%,#0b1030,#020308 75%)}' +
    '.tt-page,.tt-game{display:flex;flex-direction:column;height:100%;width:100%;max-width:500px;margin:0 auto}' +
    '.tt-pbody{flex:1;overflow-y:auto;padding:6px 2px;-webkit-overflow-scrolling:touch}' +
    '.tt-pbody h2{font-size:22px;margin:10px 0 12px;text-align:center;color:var(--gold,#f2c14e)}' +
    '.tt-pbody p{line-height:1.45;margin:8px 0}.tt-muted{color:var(--muted,#8f97b8)}' +
    '.tt-pfoot{display:flex;gap:8px;padding-top:10px}.tt-pfoot .btn{flex:1}' +
    '.tt-logo{display:grid;place-items:center;margin-top:6px}' +
    '.tt-dots{display:flex;gap:6px;justify-content:center;margin:4px 0 2px}.tt-dots i{width:7px;height:7px;border-radius:50%;background:var(--line,#253058)}.tt-dots i.on{background:var(--gold,#f2c14e)}' +
    '.tt-list{list-style:none;padding:0;margin:0;display:grid;gap:8px}.tt-list li{background:var(--card,#131a33);border:1px solid var(--line,#253058);border-radius:14px;padding:10px 12px;line-height:1.42;font-size:14px}.tt-list li b{color:var(--gold,#f2c14e)}' +
    '.tt-win-box{background:#132a20;border:1px solid #1d6b52;border-radius:14px;padding:10px 12px;line-height:1.42}' +
    '.tt-role{display:flex;gap:10px;align-items:center;background:var(--card,#131a33);border:1px solid var(--line,#253058);border-radius:14px;padding:8px}.tt-role img{width:52px;height:70px;object-fit:cover;border-radius:10px;flex:none;background:#000}.tt-role b{display:block;margin-bottom:2px}.tt-role.maf b{color:var(--red2,#ff4d61)}.tt-role span{font-size:13px;line-height:1.35;color:#d5d9ec}' +
    '.tt-top{display:flex;justify-content:space-between;align-items:center;font-weight:800;margin-bottom:8px}.tt-tag{background:var(--gold,#f2c14e);color:#2a1d00;border-radius:8px;padding:3px 8px;font-size:12px}#ttPhase{color:var(--gold2,#ffe9a8);font-size:14px;text-align:right}' +
    '.tt-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:6px}' +
    '.tt-tile{position:relative;background:var(--card,#131a33);border:1px solid var(--line,#253058);border-radius:14px;padding:8px 4px 6px;text-align:center;transition:.25s;min-height:88px;user-select:none}' +
    '.tt-av{width:46px;height:46px;margin:0 auto;border-radius:50%;overflow:hidden;display:grid;place-items:center;transition:filter .4s}.tt-av>*{width:100%!important;height:100%!important}' +
    '.tt-name{font-size:11px;font-weight:700;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.tt-badge{font-size:10px;font-weight:800;margin-top:2px;color:var(--gold,#f2c14e);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.tt-badge.maf{color:var(--red2,#ff4d61)}.tt-badge.ok{color:var(--green,#3ccf7a)}' +
    '.tt-tile.me{border-color:var(--gold,#f2c14e)}.tt-tile.speak{box-shadow:0 0 0 2px var(--green,#3ccf7a),0 0 16px #3ccf7a88;transform:scale(1.03)}' +
    '.tt-tile.dead{opacity:.4;filter:grayscale(1)}.tt-tile.sleep .tt-av{filter:brightness(.22)}.tt-tile.sleep::after{content:"💤";position:absolute;top:4px;right:6px;font-size:13px}' +
    '.tt-tile.pick{border-color:var(--red2,#ff4d61);cursor:pointer;animation:ttp 1.2s infinite}@keyframes ttp{50%{box-shadow:0 0 14px #ff4d6188}}' +
    '.tt-votes{position:absolute;top:4px;left:6px;background:var(--red,#d61f33);color:#fff;border-radius:9px;font-size:11px;font-weight:800;padding:1px 6px}' +
    '.tt-feed{flex:1;min-height:50px;overflow:hidden;display:flex;flex-direction:column;justify-content:flex-end;gap:4px;font-size:13px;margin:8px 0}' +
    '.tt-feed div{background:#0e1428cc;border-radius:10px;padding:6px 9px;opacity:.55;line-height:1.35}.tt-feed div:last-child{opacity:1;border:1px solid var(--line,#253058)}.tt-feed b{color:var(--gold2,#ffe9a8)}.tt-feed .sys{color:var(--ice,#bfe9ff)}' +
    '.tt-panel{flex:none}.tt-hint{background:linear-gradient(160deg,#2b2210,#15120a);border:1px solid #5a4719;border-radius:16px;padding:11px 12px;margin-bottom:8px;max-height:38vh;overflow-y:auto}' +
    '.tt-ht{font-weight:800;color:var(--gold,#f2c14e);margin-bottom:4px}.tt-hp{line-height:1.42;font-size:14px}' +
    '.tt-ask{font-weight:700;margin-bottom:8px;line-height:1.35}.tt-note{font-size:12px;color:var(--muted,#8f97b8);margin:-4px 0 8px}' +
    '.tt-opts{display:grid;grid-template-columns:1fr 1fr;gap:6px}.tt-opts.one{grid-template-columns:1fr}.tt-opts .btn{padding:10px 8px;font-size:13px;text-transform:none;letter-spacing:0}' +
    '.tt-wait{text-align:center;color:var(--muted,#8f97b8);padding:14px;border:1px dashed var(--line,#253058);border-radius:14px;cursor:pointer}' +
    '.tt-rc{display:flex;gap:12px;align-items:center;background:var(--card,#131a33);border:1px solid var(--gold,#f2c14e);border-radius:16px;padding:10px;margin-bottom:8px}.tt-rc img{width:74px;height:100px;object-fit:cover;border-radius:12px;flex:none;background:#000}.tt-rc b{font-size:17px;color:var(--gold,#f2c14e)}.tt-rc p{margin:4px 0 0;font-size:13px;line-height:1.35}' +
    '.tt-end{text-align:center;margin-bottom:8px}.tt-endw{font-size:22px;font-weight:900;margin-bottom:4px}.tt-endw.maf{color:var(--red2,#ff4d61)}.tt-endw.civ{color:var(--green,#3ccf7a)}.tt-end p{font-size:14px;line-height:1.4;margin:6px 0}' +
    '.tt-rules li.ban{border-color:var(--red,#d61f33)}.tt-rules li .tt-b{display:inline-block;margin-top:6px;background:#3a0f16;color:var(--red2,#ff4d61);border-radius:8px;padding:2px 8px;font-size:12px;font-weight:800}' +
    '.tt-banbox{background:#3a0f16;border:1px solid var(--red,#d61f33);color:var(--red2,#ff4d61);border-radius:14px;padding:12px;font-weight:800;margin:10px 0;line-height:1.4}' +
    '.tt-agree{display:flex;gap:10px;align-items:flex-start;padding:12px;border-radius:12px;background:var(--card,#131a33);border:1px solid var(--line,#253058);line-height:1.35;cursor:pointer}.tt-agree input{width:22px;height:22px;flex:none;margin:0;accent-color:#f2c14e}' +
    '.tt-err{color:var(--red2,#ff4d61);font-size:13px;text-align:center;min-height:18px;margin-top:6px}.tt-shake{animation:tts .4s}@keyframes tts{25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}';

  // ---------------- Общие помощники ----------------
  var ROOT, G;
  function q(sel) { return ROOT.querySelector(sel); }
  function avHtml(id) { try { if (typeof ART !== 'undefined' && ART.avatar) return ART.avatar(id, 46); } catch (e) {} return ''; }
  function roleImg(r) { return '<img src="roles/' + r + '.webp" alt="">'; }
  function page(body, foot) { ROOT.className = 'nt'; ROOT.innerHTML = '<div class="tt-page"><div class="tt-pbody">' + body + '</div><div class="tt-pfoot">' + foot + '</div></div>'; }
  function wait(ms) { return new Promise(function (res) { var t = setTimeout(go, ms); G.skip = go; function go() { clearTimeout(t); G.skip = null; res(); } }); }

  function welcome() {
    return new Promise(function (res) {
      function draw() {
        var logo = ''; try { logo = ART.logo(170); } catch (e) {}
        page('<div class="tt-logo">' + logo + '</div><h2>' + esc(L('welcomeT')) + '</h2><p>' + esc(L('welcomeP')) + '</p><p class="tt-muted">' + esc(L('welcomeTime')) + '</p>' + (typeof langPicker === 'function' ? langPicker() : ''),
          '<button class="btn gold wide" id="ttGo">' + esc(L('start')) + '</button>');
        q('#ttGo').onclick = function () { res(); };
        ROOT.querySelectorAll('[data-lang]').forEach(function (b) { b.addEventListener('click', function () { setTimeout(draw, 60); }); });
      }
      draw();
    });
  }

  function slides() {
    var list = function (a) { return '<ul class="tt-list">' + a.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>'; };   // тексты наши, с <b>
    var S = [
      function () { return '<h2>' + esc(L('s1T')) + '</h2><p>' + esc(L('s1P')) + '</p><div class="tt-win-box">🏆 ' + esc(L('s1W')) + '</div>'; },
      function () { return '<h2>' + esc(L('s2T')) + '</h2><div class="tt-list">' + ROLES.map(function (r) { return '<div class="tt-role ' + (isMaf(r) ? 'maf' : '') + '">' + roleImg(r) + '<div><b>' + esc(L('role_' + r)) + '</b><span>' + esc(L('desc_' + r)) + '</span></div></div>'; }).join('') + '</div>'; },
      function () { return '<h2>' + esc(L('s3T')) + '</h2>' + list(L('s3')); },
      function () { return '<h2>' + esc(L('s4T')) + '</h2>' + list(L('s4')); },
    ];
    var i = 0;
    return new Promise(function (res) {
      function draw() {
        var dots = '<div class="tt-dots">' + S.map(function (_, k) { return '<i class="' + (k === i ? 'on' : '') + '"></i>'; }).join('') + '</div>';
        page(S[i]() , (i ? '<button class="btn ghost" id="ttB">' + esc(L('back')) + '</button>' : '') + '<button class="btn gold" id="ttN">' + esc(L('next')) + '</button>');
        q('.tt-pbody').insertAdjacentHTML('afterbegin', dots);
        q('#ttN').onclick = function () { if (++i >= S.length) res(); else draw(); };
        if (q('#ttB')) q('#ttB').onclick = function () { i--; draw(); };
      }
      draw();
    });
  }

  // ---------------- Партия с ботами ----------------
  function P(id) { return G.ps.find(function (p) { return p.id === id; }); }
  function alive() { return G.ps.filter(function (p) { return p.alive; }); }
  function ME() { return P('me'); }

  function shell() {
    ROOT.innerHTML = '<div class="tt-game"><div class="tt-top"><span class="tt-tag">' + esc(L('title')) + '</span><span id="ttPhase"></span></div>' +
      '<div class="tt-grid" id="ttGrid"></div><div class="tt-feed" id="ttFeed"></div><div class="tt-panel" id="ttPanel"></div></div>';
    q('#ttGrid').onclick = function (e) {
      var t = e.target.closest('.tt-tile.pick'); if (t && G.pickFn) G.pickFn(t.dataset.id);
    };
    q('#ttPanel').addEventListener('click', function (e) { if (e.target.closest('.tt-wait') && G.skip) G.skip(); });
    grid();
  }
  function badgeOf(p) {
    var me = ME();
    if (p.id === 'me') return { t: L('role_' + p.role), c: isMaf(p.role) ? 'maf' : '' };
    if (p.shown) return { t: L('role_' + p.role), c: isMaf(p.role) ? 'maf' : 'ok' };
    if (isMaf(me.role) && isMaf(p.role)) return { t: L('partner'), c: 'maf' };
    if (G.checks[p.id] != null) return { t: G.checks[p.id] ? L('checkedMaf') : L('checkedCiv'), c: G.checks[p.id] ? 'maf' : 'ok' };
    if (G.donChecks[p.id] != null) return { t: G.donChecks[p.id] ? L('donSher') : L('donNot'), c: G.donChecks[p.id] ? 'maf' : '' };
    return null;
  }
  function grid() {
    var me = ME();
    q('#ttGrid').innerHTML = G.ps.map(function (p) {
      var c = ['tt-tile'];
      if (!p.alive) c.push('dead');
      if (p.id === 'me') c.push('me');
      if (G.speaker === p.id) c.push('speak');
      if (G.pickable && G.pickable.indexOf(p.id) >= 0) c.push('pick');
      if (G.night && p.alive && p.id !== 'me' && !(G.zero && isMaf(me.role) && isMaf(p.role))) c.push('sleep');
      var b = badgeOf(p);
      return '<div class="' + c.join(' ') + '" data-id="' + p.id + '">' + (G.votes && G.votes[p.id] ? '<div class="tt-votes">' + G.votes[p.id] + '</div>' : '') +
        '<div class="tt-av">' + avHtml(p.av) + '</div><div class="tt-name">' + esc(p.name) + '</div>' + (b ? '<div class="tt-badge ' + b.c + '">' + esc(b.t) + '</div>' : '') + '</div>';
    }).join('');
  }
  function phase(k) {
    G.ph = k;
    var d = G.day && ['free', 'speech', 'vote', 'lastword', 'night', 'morning'].indexOf(k) >= 0 ? L('dayN', { n: G.day }) + ' · ' : '';
    q('#ttPhase').textContent = d + L('ph_' + k);
    ROOT.classList.toggle('tt-night', !!G.night);
  }
  function feed(html, sys) {
    G.feed.push('<div class="' + (sys ? 'sys' : '') + '">' + html + '</div>');
    if (G.feed.length > 5) G.feed.shift();
    q('#ttFeed').innerHTML = G.feed.join('');
  }
  function panel(html) { q('#ttPanel').innerHTML = html; }
  function hint(title, text, btn) {
    return new Promise(function (res) {
      panel('<div class="tt-hint"><div class="tt-ht">💡 ' + esc(title) + '</div><div class="tt-hp">' + esc(text) + '</div></div><button class="btn gold wide" id="ttNext">' + esc(btn || L('next')) + '</button>');
      q('#ttNext').onclick = function () { res(); };
    });
  }
  function waiting(ms) { panel('<div class="tt-wait">⏩ ' + esc(L('tapSkip')) + '</div>'); return wait(ms); }
  // выбор: opts = [{id,label,cls}], ids — игроки, на которых можно нажать прямо на столе
  function choose(text, opts, ids, note, one) {
    return new Promise(function (res) {
      var done = function (v) { G.pickable = null; G.pickFn = null; grid(); res(v); };
      G.pickable = ids || null; G.pickFn = ids ? done : null; grid();
      panel('<div class="tt-ask">' + esc(text) + '</div>' + (note ? '<div class="tt-note">' + esc(note) + '</div>' : '') +
        '<div class="tt-opts ' + (one ? 'one' : '') + '">' + opts.map(function (o, i) { return '<button class="btn ' + (o.cls || '') + '" data-o="' + i + '">' + esc(o.label) + '</button>'; }).join('') + '</div>');
      q('#ttPanel').querySelectorAll('[data-o]').forEach(function (b) { b.onclick = function () { done(opts[+b.dataset.o].id); }; });
    });
  }
  var asOpts = function (list) { return list.map(function (p) { return { id: p.id, label: p.name }; }); };
  var ids = function (list) { return list.map(function (p) { return p.id; }); };
  async function say(id, text) {
    G.speaker = id; grid();
    feed('<b>' + esc(P(id).name) + ':</b> ' + esc(text));
    await waiting(1900);
  }
  function hush() { G.speaker = null; grid(); }

  function setup() {
    var roles = shuffle(['don', 'mafia', 'doctor', 'sheriff', 'civilian', 'civilian', 'civilian']);
    var me = (typeof S !== 'undefined' && S && S.me) || {};
    var avs = ((typeof S !== 'undefined' && S && S.avatars) || ['a1', 'a2', 'a3', 'a4']).filter(function (a) { return a !== me.avatar; });
    avs = shuffle(avs.slice());
    var names = shuffle(L('bots').slice());
    var seat = Math.floor(Math.random() * 7), ps = [], bi = 0;
    for (var i = 0; i < 7; i++) {
      if (i === seat) ps.push({ id: 'me', name: (me.name || L('me')), av: me.avatar || 'a1', role: roles[i], alive: true });
      else { ps.push({ id: 'b' + bi, name: '🤖 ' + names[bi], av: avs[bi % avs.length] || 'a1', role: roles[i], alive: true }); bi++; }
    }
    G = { ps: ps, day: 0, checks: {}, donChecks: {}, botSher: {}, feed: [], lastHealed: null, acc: {}, firstLast: true, votes: null, night: false };
  }

  function winner() {
    var a = alive(), m = a.filter(function (p) { return isMaf(p.role); }).length;
    if (m === 0) return 'civ';
    if (m >= a.length - m) return 'maf';
    return null;
  }
  // что скажет бот в речи
  function botLine(p) {
    if (p.role === 'sheriff') {
      var found = Object.keys(G.botSher).filter(function (id) { return G.botSher[id] && P(id).alive; })[0];
      if (found) { G.acc[found] = (G.acc[found] || 0) + 3; return L('botSheriff', { name: P(found).name }); }
    }
    if (Math.random() < 0.25) return L('botSpeech')[0];
    var cand = alive().filter(function (x) { return x.id !== p.id && !(isMaf(p.role) && isMaf(x.role)) && !(G.day === 1 && x.id === 'me'); });
    if (!cand.length) return L('botSpeech')[0];
    var t = pick(cand);
    G.acc[t.id] = (G.acc[t.id] || 0) + 1;
    return pick(L('botSpeech').slice(1)).replace('{name}', t.name);
  }
  function botConsensus() {
    var a = alive(), best = null, bs = 0;
    a.forEach(function (p) { var s = G.acc[p.id] || 0; if (s > bs) { bs = s; best = p.id; } });
    if (best) return best;
    var c = a.filter(function (p) { return !(G.day === 1 && p.id === 'me'); });
    return pick(c.length ? c : a).id;
  }

  async function lastWord(id) {
    phase('lastword');
    if (G.firstLast) { G.firstLast = false; await hint(L('lastT'), L('lastP')); }
    var p = P(id);
    if (id === 'me') {
      var o = L('myLastOpts');
      var c = await choose(L('myLast'), o.map(function (t, i) { return { id: i, label: t }; }), null, null, true);
      G.speaker = 'me'; feed('<b>' + esc(p.name) + ':</b> ' + esc(o[c])); grid();
    } else {
      var others = alive().filter(function (x) { return x.id !== id; });
      await say(id, pick(L('botLast')).replace('{name}', others.length ? pick(others).name : ''));
    }
    p.alive = false; p.shown = true; hush();
    feed(esc(L('roleWas', { name: p.name, role: L('role_' + p.role) })), true);
    if (id === 'me') await hint(L('youDiedT'), L('youDiedP'));
  }

  async function day() {
    var me = ME();
    G.day++;
    // Балаган
    phase('free');
    if (G.day === 1) await hint(L('freeT'), L('freeP'));
    var talkers = shuffle(alive().filter(function (p) { return p.id !== 'me'; })).slice(0, 3);
    var lines = shuffle(L('botFree').slice());
    for (var i = 0; i < talkers.length; i++) await say(talkers[i].id, lines[i]);
    hush();
    // Речи
    phase('speech');
    if (G.day === 1) await hint(L('speechT'), L('speechP'));
    var a = alive(), st = (G.day - 1) % a.length, order = a.slice(st).concat(a.slice(0, st));
    for (var k = 0; k < order.length; k++) {
      var p = order[k]; if (!p.alive) continue;
      if (p.id === 'me') {
        G.speaker = 'me'; grid();
        var sus = pick(alive().filter(function (x) { return x.id !== 'me'; }));
        var opts = L('mySpeechOpts').map(function (t, n) { return { id: 's' + n, label: t.replace('{name}', sus.name) }; });
        var known = me.role === 'sheriff' && Object.keys(G.checks).filter(function (id) { return G.checks[id] && P(id).alive; })[0];
        if (known) opts.unshift({ id: 'sh', label: L('sheriffSpeech', { name: P(known).name }) });
        opts.push({ id: 'pass', label: L('sp_pass'), cls: 'ghost' });
        var c = await choose(L('mySpeech'), opts, null, null, true);
        if (c !== 'pass') {
          var o = opts.find(function (x) { return x.id === c; });
          feed('<b>' + esc(me.name) + ':</b> ' + esc(o.label));
          if (c === 's1') G.acc[sus.id] = (G.acc[sus.id] || 0) + 1;
          if (c === 'sh') G.acc[known] = (G.acc[known] || 0) + 3;
        }
      } else await say(p.id, botLine(p));
    }
    hush();
    // Голосование
    phase('vote');
    if (G.day === 1) await hint(L('voteT'), L('voteP'));
    var votes = {}, al = alive();
    if (me.alive) {
      var cand = al.filter(function (x) { return x.id !== 'me'; });
      var v = await choose(L('voteAsk'), asOpts(cand).concat([{ id: 'skip', label: L('voteSkip'), cls: 'ghost' }]), ids(cand));
      votes.me = v;
      if (v !== 'skip') feed(esc(L('youVoted', { name: P(v).name })), true);
    }
    var C = botConsensus();
    al.forEach(function (b) {
      if (b.id === 'me') return;
      var others = al.filter(function (x) { return x.id !== b.id; });
      votes[b.id] = (b.id !== C && Math.random() < 0.8) ? C : pick(others).id;
    });
    var cnt = {};
    Object.keys(votes).forEach(function (k) { var t = votes[k]; if (t !== 'skip') cnt[t] = (cnt[t] || 0) + 1; });
    G.votes = cnt; grid();
    var max = 0, top = [];
    Object.keys(cnt).forEach(function (k) { if (cnt[k] > max) { max = cnt[k]; top = [k]; } else if (cnt[k] === max) top.push(k); });
    await waiting(2200);
    G.votes = null; grid();
    G.acc = {};
    if (top.length !== 1) { feed(esc(L('noOut')), true); await hint(L('tieT'), L('tieP')); return; }
    feed(esc(L('outLine', { name: P(top[0]).name })), true);
    await lastWord(top[0]);
  }

  async function night() {
    var me = ME();
    G.night = true; phase('night'); grid();
    if (G.day === 1) await hint(L('nightT'), L('nightP'));
    var a = alive(), target = null, heal = null;
    var civs = a.filter(function (p) { return !isMaf(p.role); });
    // мафия
    if (me.alive && isMaf(me.role)) {
      target = await choose(L('act_maf'), asOpts(civs), ids(civs), L('sportNote'));
      if (me.role === 'don') {
        var dc = a.filter(function (p) { return p.id !== 'me' && !isMaf(p.role) && G.donChecks[p.id] == null; });
        if (dc.length) {
          var d = await choose(L('act_don'), asOpts(dc), ids(dc));
          G.donChecks[d] = P(d).role === 'sheriff'; grid();
          await hint(L('nightT'), L(G.donChecks[d] ? 'don_yes' : 'don_no', { name: P(d).name }));
        }
      }
    } else {
      var vc = civs.filter(function (p) { return !(G.day === 1 && p.id === 'me'); });
      target = pick(vc.length ? vc : civs).id;
    }
    // доктор
    var doc = a.find(function (p) { return p.role === 'doctor'; });
    if (doc) {
      var hc = a.filter(function (p) { return p.id !== G.lastHealed; });
      if (doc.id === 'me') heal = await choose(L('act_doc'), asOpts(hc), ids(hc));
      else heal = pick(hc).id;
    }
    // шериф
    var sh = a.find(function (p) { return p.role === 'sheriff'; });
    if (sh) {
      var sc = a.filter(function (p) { return p.id !== sh.id && G.checks[p.id] == null && G.botSher[p.id] == null; });
      if (!sc.length) sc = a.filter(function (p) { return p.id !== sh.id; });
      if (sh.id === 'me') {
        var s = await choose(L('act_sher'), asOpts(sc), ids(sc));
        G.checks[s] = isMaf(P(s).role); grid();
        await hint(L('nightT'), L(G.checks[s] ? 'sher_yes' : 'sher_no', { name: P(s).name }));
      } else { var t = pick(sc); G.botSher[t.id] = isMaf(t.role); }
    }
    if (me.alive && me.role === 'civilian') await hint(L('nightT'), L('act_civ'));
    feed(esc(L('sleep')), true);
    await waiting(1500);
    G.lastHealed = heal;
    G.night = false;
    phase('morning'); grid();
    var killed = target && target !== heal ? target : null;
    if (!killed) { feed(esc(L(target ? 'saved' : 'noKill')), true); await hint(L('morningT'), L(target ? 'saved' : 'noKill')); return; }
    feed(esc(L('killed', { name: P(killed).name })), true);
    await hint(L('morningT'), L('killed', { name: P(killed).name }));
    await lastWord(killed);
  }

  async function game() {
    setup();
    ROOT.className = 'nt';
    shell();
    phase('table');
    await hint(L('tableT'), L('tableP'));
    // раздача ролей
    phase('roles');
    await hint(L('dealT'), L('dealP'));
    var me = ME();
    await new Promise(function (res) {
      panel('<div class="tt-rc">' + roleImg(me.role) + '<div><b>' + esc(L('yourRole', { role: L('role_' + me.role) })) + '</b><p>' + esc(L('desc_' + me.role)) + '</p><p class="tt-muted">' + esc(L(isMaf(me.role) ? 'goal_maf' : 'goal_civ')) + '</p></div></div><button class="btn gold wide" id="ttNext">' + esc(L('next')) + '</button>');
      q('#ttNext').onclick = function () { res(); };
    });
    // договорная ночь (мафий двое)
    G.night = true; G.zero = true; phase('zero'); grid();
    var partner = G.ps.find(function (p) { return p.id !== 'me' && isMaf(p.role); });
    await hint(L('zeroT'), isMaf(me.role) ? L('zeroMaf', { name: partner.name }) : L('zeroCiv'));
    G.night = false; G.zero = false; grid();
    // дни и ночи до победы
    var w = null;
    for (var n = 0; n < 8 && !w; n++) {
      await day(); w = winner(); if (w) break;
      await night(); w = winner();
    }
    // итоги
    phase('end');
    G.ps.forEach(function (p) { p.shown = true; }); grid();
    var team = isMaf(me.role) ? 'maf' : 'civ';
    await new Promise(function (res) {
      panel('<div class="tt-end">' + (w ? '<div class="tt-endw ' + w + '">' + esc(L(w === 'maf' ? 'winMaf' : 'winCiv')) + '</div><p><b>' + esc(L(w === team ? 'youWin' : 'youLose')) + '</b></p>' : '') +
        '<p class="tt-muted">' + esc(L('endP')) + '</p></div><button class="btn gold wide" id="ttNext">' + esc(L('toRules')) + '</button>');
      q('#ttNext').onclick = function () { res(); };
    });
  }

  function rules() {
    return new Promise(function (res) {
      ROOT.classList.remove('tt-night');
      var banTag = '<br><span class="tt-b">⛔ ' + esc(L('ban')) + '</span>';
      page('<h2>' + esc(L('rulesT')) + '</h2><ul class="tt-list tt-rules">' +
        '<li>🔞 ' + esc(L('r_age')) + '</li>' +
        '<li class="ban">📵 ' + esc(L('r_cam')) + banTag + '</li>' +
        '<li class="ban">🤐 ' + esc(L('r_talk')) + banTag + '</li>' +
        '<li>🎙 ' + esc(L('r_game')) + '</li></ul>' +
        '<div class="tt-banbox">' + esc(L('banBox')) + '</div>' +
        '<label class="tt-agree" id="ttAgr"><input type="checkbox" id="ttChk"><span>' + esc(L('agree')) + '</span></label><div class="tt-err" id="ttErr"></div>',
        '<button class="btn primary wide" id="ttAcc">' + esc(L('accept')) + '</button>');
      q('#ttAcc').onclick = function () {
        if (!q('#ttChk').checked) {
          var a = q('#ttAgr'); a.classList.remove('tt-shake'); void a.offsetWidth; a.classList.add('tt-shake');
          q('#ttErr').textContent = L('tick'); return;
        }
        res();
      };
    });
  }

  function finish() {
    var id = (typeof S !== 'undefined' && S && S.me && S.me.id) || '';
    try { localStorage.setItem(DONE_KEY + id, '1'); } catch (e) {}
    try { send({ type: 'agree' }); } catch (e) {}
    if (ROOT) ROOT.remove();
    ROOT = null; active = false; window.TUT_ACTIVE = false;
    try { toast(L('done')); } catch (e) {}
    try { if (typeof maybeOfferInstall === 'function') maybeOfferInstall(); } catch (e) {}
  }

  async function run() {
    if (!document.getElementById('ttCss')) { var st = document.createElement('style'); st.id = 'ttCss'; st.textContent = CSS; document.head.appendChild(st); }
    ROOT = document.createElement('div'); ROOT.id = 'tut'; ROOT.className = 'nt';
    document.body.appendChild(ROOT);
    try { closeModal(); } catch (e) {}
    try {
      await welcome();
      await slides();
      await game();
    } catch (e) { console.error('tutorial', e); }   // если что-то сломалось — всё равно показываем правила, игрок не застрянет
    await rules();
    finish();
  }

  // Нужно ли обучение этому игроку
  window.needTutorial = function (me) {
    if (active) return true;
    if (!me || !me.id) return false;
    var done = false; try { done = localStorage.getItem(DONE_KEY + me.id) === '1'; } catch (e) {}
    if (done && me.agreed) return false;
    return !me.agreed || (me.games || 0) === 0;
  };
  window.startTutorial = function () {
    if (active) return;
    active = true; window.TUT_ACTIVE = true;
    run();
  };
})();
