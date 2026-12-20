"""Переводы: русский, английский, армянский.

tr(lang, "ключ", **параметры). Если перевода нет — берётся русский.
"""
LANGS = ("ru", "en", "hy")
FLAGS = {"ru": "🇷🇺", "en": "🇬🇧", "hy": "🇦🇲"}
LANG_NAMES = {"ru": "Русский", "en": "English", "hy": "Հայերեն"}
_IDX = {"ru": 0, "en": 1, "hy": 2}

S: dict[str, tuple[str, str, str]] = {}


def _(key: str, ru: str, en: str, hy: str):
    S[key] = (ru, en, hy)


def tr(lang: str, key: str, **kw) -> str:
    v = S[key]
    s = v[_IDX.get(lang, 0)] or v[0]
    return s.format(**kw) if kw else s


# ================================================================ язык и старт
_("choose_lang",
  "🌐 <b>Выбери язык / Choose language / Ընտրիր լեզուն</b>",
  "🌐 <b>Выбери язык / Choose language / Ընտրիր լեզուն</b>",
  "🌐 <b>Выбери язык / Choose language / Ընտրիր լեզուն</b>")
_("lang_set", "Язык: {name}", "Language: {name}", "Լեզուն՝ {name}")
_("welcome",
  "👋 <b>Добро пожаловать!</b>\n🎁 Тебе подарок: <b>{days} дня</b> можно открывать столы бесплатно.",
  "👋 <b>Welcome!</b>\n🎁 A gift for you: <b>{days} days</b> of free table creation.",
  "👋 <b>Բարի գալուստ։</b>\n🎁 Նվեր քեզ․ <b>{days} օր</b> կարող ես սեղաններ բացել անվճար։")
_("welcome_ref",
  "🤝 Ты пришёл по приглашению: +{coins} 🪙 на счёт.",
  "🤝 You joined by invitation: +{coins} 🪙 to your balance.",
  "🤝 Դու եկել ես հրավերով․ +{coins} 🪙 քո հաշվին։")
_("menu",
  "🎭 <b>{bot}</b>\n\nИграй прямо здесь: открой лобби, сядь за стол — и бот сам проведёт игру. "
  "За задания в партии начисляются очки рейтинга и монеты 🪙.",
  "🎭 <b>{bot}</b>\n\nPlay right here: open the lobby, take a seat — the bot runs the game. "
  "Tasks in a match earn rating points and coins 🪙.",
  "🎭 <b>{bot}</b>\n\nԽաղա՛ հենց այստեղ․ բացիր լոբբին, նստիր սեղանի շուրջ, և բոտն ինքը կվարի խաղը։ "
  "Խաղի առաջադրանքների համար ստանում ես վարկանիշային միավորներ և մետաղադրամներ 🪙։")
_("menu_status", "🪙 {coins} · 🎫 {tickets}", "🪙 {coins} · 🎫 {tickets}", "🪙 {coins} · 🎫 {tickets}")
_("vip_tag", "👑 VIP ещё {days} дн.", "👑 VIP {days} d. left", "👑 VIP՝ ևս {days} օր")
_("in_game_now",
  "Ты за столом #{id}, игра идёт. Следи за сообщениями бота.",
  "You are at table #{id}, the game is on. Watch the bot's messages.",
  "Դու #{id} սեղանի շուրջ ես, խաղը ընթանում է։ Հետևիր բոտի հաղորդագրություններին։")
_("press_start",
  "Нажми /start, чтобы открыть меню и найти стол.",
  "Press /start to open the menu and find a table.",
  "Սեղմիր /start՝ մենյուն բացելու և սեղան գտնելու համար։")

# кнопки
_("btn_lobby", "🎲 Лобби — найти стол", "🎲 Lobby — find a table", "🎲 Լոբբի՝ գտնել սեղան")
_("btn_new", "➕ Создать стол", "➕ Create a table", "➕ Ստեղծել սեղան")
_("btn_top", "🏆 Рейтинг", "🏆 Rating", "🏆 Վարկանիշ")
_("btn_me", "👤 Профиль", "👤 Profile", "👤 Պրոֆիլ")
_("btn_rules", "📖 Правила", "📖 Rules", "📖 Կանոններ")
_("btn_roles", "🎭 Роли", "🎭 Roles", "🎭 Դերեր")
_("btn_news", "📰 Новости", "📰 News", "📰 Նորություններ")
_("btn_shop", "🛒 Магазин", "🛒 Shop", "🛒 Խանութ")
_("btn_daily", "🎁 Бонус дня", "🎁 Daily bonus", "🎁 Օրվա բոնուս")
_("btn_ref", "🤝 Пригласить друзей", "🤝 Invite friends", "🤝 Հրավիրել ընկերներին")
_("btn_promo", "🎟 Промокод", "🎟 Promo code", "🎟 Պրոմոկոդ")
_("btn_lang", "🌐 Язык", "🌐 Language", "🌐 Լեզու")
_("btn_menu", "⬅️ Меню", "⬅️ Menu", "⬅️ Մենյու")
_("btn_refresh", "🔄 Обновить", "🔄 Refresh", "🔄 Թարմացնել")
_("btn_play", "🎲 Играть в {bot}", "🎲 Play {bot}", "🎲 Խաղալ {bot}")
_("btn_shop_back", "⬅️ Магазин", "⬅️ Shop", "⬅️ Խանութ")
_("btn_share", "📤 Поделиться ссылкой", "📤 Share the link", "📤 Կիսվել հղումով")
_("btn_begin", "▶️ Начать игру", "▶️ Start the game", "▶️ Սկսել խաղը")
_("btn_leave", "🚪 Выйти из-за стола", "🚪 Leave the table", "🚪 Հեռանալ սեղանից")
_("btn_to_lobby", "🎲 В лобби", "🎲 To lobby", "🎲 Լոբբի")
_("btn_nobody", "⏭ Никого", "⏭ Nobody", "⏭ Ոչ ոքի")
_("btn_skip", "⏩ К голосованию", "⏩ To the vote", "⏩ Քվեարկության")
_("tab_all", "🏆 Всё время", "🏆 All time", "🏆 Ընդհանուր")
_("tab_day", "📅 День", "📅 Day", "📅 Օր")
_("tab_week", "🗓 Неделя", "🗓 Week", "🗓 Շաբաթ")
_("flt_all", "Все", "All", "Բոլորը")

# ================================================================ звания / задания
_("rank0", "🌱 Новичок", "🌱 Rookie", "🌱 Նորեկ")
_("rank1", "🕶 Свидетель", "🕶 Witness", "🕶 Վկա")
_("rank2", "🔎 Детектив", "🔎 Detective", "🔎 Դետեկտիվ")
_("rank3", "🎩 Авторитет", "🎩 Boss", "🎩 Հեղինակություն")
_("rank4", "👑 Крёстный отец", "👑 Godfather", "👑 Կնքահայր")
_("task_kill", "🔪 Убийств", "🔪 Kills", "🔪 Սպանություններ")
_("task_save", "💉 Спасений", "💉 Saves", "💉 Փրկություններ")
_("task_find", "🕵️ Мафий найдено", "🕵️ Mafia found", "🕵️ Գտնված մաֆիա")
_("task_guard", "🛡 Закрыто собой", "🛡 Shielded", "🛡 Փակված մարմնով")
_("task_block", "💋 Сорвано действий", "💋 Actions blocked", "💋 Խափանված գործողություն")
_("task_vote", "🗳 Верных голосов", "🗳 Correct votes", "🗳 Ճիշտ ձայներ")

# ================================================================ роли
_("role_mafia", "🔪 Мафия", "🔪 Mafia", "🔪 Մաֆիա")
_("role_maniac", "🪓 Маньяк", "🪓 Maniac", "🪓 Մանիակ")
_("role_doctor", "💉 Доктор", "💉 Doctor", "💉 Բժիշկ")
_("role_sheriff", "🕵️ Комиссар", "🕵️ Sheriff", "🕵️ Կոմիսար")
_("role_courtesan", "💋 Любовница", "💋 Courtesan", "💋 Սիրուհի")
_("role_bodyguard", "🛡 Телохранитель", "🛡 Bodyguard", "🛡 Թիկնապահ")
_("role_civilian", "👤 Мирный житель", "👤 Civilian", "👤 Խաղաղ քաղաքացի")
_("role_don", "🎩 Дон", "🎩 Don", "🎩 Դոն")
_("role_mayor", "🎖 Мэр", "🎖 Mayor", "🎖 Քաղաքապետ")
_("role_sergeant", "👮 Сержант", "👮 Sergeant", "👮 Սերժանտ")
_("role_jester", "🤡 Шут", "🤡 Jester", "🤡 Խեղկատակ")

_("hint_don",
  "Глава мафии. Ночью выбираешь жертву вместе с напарниками, и твой голос весит вдвое. "
  "Комиссар при проверке видит тебя как «не мафию».",
  "Head of the mafia. At night you pick a victim with your partners, and your vote counts double. "
  "The sheriff sees you as «not mafia» when checking.",
  "Մաֆիայի գլուխը։ Գիշերը գործընկերների հետ զոհ ես ընտրում, և քո ձայնը կրկնակի է։ "
  "Ստուգելիս կոմիսարը քեզ տեսնում է որպես «ոչ մաֆիա»։")
_("hint_mayor",
  "Ты играешь за город. На дневном голосовании твой голос считается за два.",
  "You play for the town. In the day vote your vote counts as two.",
  "Դու խաղում ես քաղաքի կողմից։ Ցերեկային քվեարկությունում քո ձայնը հաշվվում է երկու։")
_("hint_sergeant",
  "Помощник комиссара. Ты узнаёшь результаты всех его проверок, а если комиссар погибнет — займёшь его место.",
  "The sheriff's assistant. You learn the results of all their checks, and if the sheriff dies you take their place.",
  "Կոմիսարի օգնականը։ Դու իմանում ես նրա բոլոր ստուգումների արդյունքները, իսկ եթե կոմիսարը զոհվի՝ կզբաղեցնես նրա տեղը։")
_("hint_jester",
  "Ты играешь сам за себя. Твоя цель — чтобы город казнил тебя на голосовании. "
  "Добьёшься этого — получишь победу, даже если партия продолжится без тебя. Смерть ночью — проигрыш.",
  "You play for yourself. Your goal is to get the town to execute you in the vote. "
  "Manage it and you win, even if the game goes on without you. Dying at night is a loss.",
  "Դու խաղում ես քո համար։ Քո նպատակն է, որ քաղաքը քեզ մահապատժի ենթարկի քվեարկությամբ։ "
  "Եթե հաջողվի՝ կհաղթես, նույնիսկ եթե խաղը շարունակվի առանց քեզ։ Գիշերը մահանալը պարտություն է։")
_("prompt_don", "🎩 Выбери жертву (твой голос ×2):", "🎩 Choose a victim (your vote ×2):", "🎩 Ընտրիր զոհին (քո ձայնը ×2)՝")
_("when_from", "от {n} игроков", "from {n} players", "{n} խաղացողից սկսած")
_("sergeant_info", "👮 Комиссар {sheriff} провёл проверку:", "👮 Sheriff {sheriff} made a check:",
  "👮 Կոմիսար {sheriff}-ը ստուգում կատարեց՝")
_("sergeant_promoted", "👮➡️🕵️ Комиссар погиб. Теперь ты — <b>комиссар</b>: каждую ночь проверяешь одного игрока.",
  "👮➡️🕵️ The sheriff is dead. You are now the <b>sheriff</b>: every night you check one player.",
  "👮➡️🕵️ Կոմիսարը զոհվեց։ Այժմ դու ես <b>կոմիսարը</b>՝ ամեն գիշեր ստուգում ես մեկ խաղացողի։")
_("jester_won", "🤡 Это был шут — {name} добился своего и забирает личную победу!",
  "🤡 That was the jester — {name} got what they wanted and takes a personal win!",
  "🤡 Դա խեղկատակն էր․ {name}-ը հասավ իր նպատակին և վերցնում է անձնական հաղթանակ։")

_("hint_mafia",
  "Каждую ночь выбирай жертву вместе с напарниками. Днём притворяйся мирным.",
  "Every night pick a victim together with your partners. By day, pretend to be a civilian.",
  "Ամեն գիշեր զոհ ընտրիր գործընկերների հետ։ Ցերեկը ձևացրու խաղաղ քաղաքացի։")
_("hint_maniac",
  "Ты играешь один — и против мафии, и против города. Каждую ночь убиваешь одного игрока. "
  "Комиссар видит тебя как «не мафию». Победишь, если останешься один на один с последним.",
  "You play alone — against both the mafia and the town. Every night you kill one player. "
  "The sheriff sees you as «not mafia». You win if you are left one-on-one with the last player.",
  "Դու խաղում ես մենակ՝ և՛ մաֆիայի, և՛ քաղաքի դեմ։ Ամեն գիշեր սպանում ես մեկ խաղացողի։ "
  "Կոմիսարը քեզ տեսնում է որպես «ոչ մաֆիա»։ Կհաղթես, եթե մնաս մեկ-մեկ վերջին խաղացողի դեմ։")
_("hint_doctor",
  "Каждую ночь можешь спасти одного игрока (в том числе себя).",
  "Every night you can save one player (yourself included).",
  "Ամեն գիշեր կարող ես փրկել մեկ խաղացողի (նաև քեզ)։")
_("hint_sheriff",
  "Каждую ночь проверяешь одного игрока: мафия он или нет (маньяк мафией не считается).",
  "Every night you check one player: mafia or not (the maniac does not count as mafia).",
  "Ամեն գիշեր ստուգում ես մեկ խաղացողի՝ մաֆիա է, թե ոչ (մանիակը մաֆիա չի համարվում)։")
_("hint_courtesan",
  "Каждую ночь ты проводишь у одного игрока — и его ночное действие срывается "
  "(убийство, лечение, проверка — любое). Себя выбрать нельзя.",
  "Every night you visit one player — and their night action fails "
  "(kill, heal, check — anything). You cannot choose yourself.",
  "Ամեն գիշեր գնում ես մեկ խաղացողի մոտ, և նրա գիշերային գործողությունը խափանվում է "
  "(սպանություն, բուժում, ստուգում՝ ցանկացածը)։ Ինքդ քեզ ընտրել չի կարելի։")
_("hint_bodyguard",
  "Каждую ночь охраняешь одного игрока. Если на него нападут — ты закроешь его собой и погибнешь, "
  "а он выживет. Себя охранять нельзя.",
  "Every night you guard one player. If they are attacked you take the hit and die, "
  "and they survive. You cannot guard yourself.",
  "Ամեն գիշեր պաշտպանում ես մեկ խաղացողի։ Եթե նրան հարձակվեն՝ կփակես նրան քո մարմնով և կմահանաս, "
  "իսկ նա կփրկվի։ Ինքդ քեզ պաշտպանել չի կարելի։")
_("hint_civilian",
  "Днём вычисляй мафию и голосуй против неё.",
  "By day, find the mafia and vote against them.",
  "Ցերեկը հայտնաբերիր մաֆիային և քվեարկիր նրա դեմ։")

_("when_civilian", "за любым столом", "at any table", "ցանկացած սեղանի շուրջ")
_("when_mafia", "за любым столом, примерно 1 на 4 игроков", "at any table, about 1 per 4 players",
  "ցանկացած սեղանի շուրջ, մոտավորապես 4 խաղացողից 1-ը")
_("when_sheriff", "от 4 игроков", "from 4 players", "4 խաղացողից սկսած")
_("when_doctor", "от 5 игроков", "from 5 players", "5 խաղացողից սկսած")
_("when_courtesan", "от 6 игроков", "from 6 players", "6 խաղացողից սկսած")
_("when_bodyguard", "от 7 игроков", "from 7 players", "7 խաղացողից սկսած")
_("when_maniac", "от 8 игроков", "from 8 players", "8 խաղացողից սկսած")

_("prompt_mafia", "🔪 Выбери жертву:", "🔪 Choose a victim:", "🔪 Ընտրիր զոհին՝")
_("prompt_maniac", "🪓 Кого убираешь?", "🪓 Who do you take out?", "🪓 Ում ես վերացնում՝")
_("prompt_doctor", "💉 Кого спасаем?", "💉 Who do we save?", "💉 Ում ենք փրկում՝")
_("prompt_sheriff", "🕵️ Кого проверяем?", "🕵️ Who do we check?", "🕵️ Ում ենք ստուգում՝")
_("prompt_courtesan", "💋 К кому идёшь этой ночью? (его действие сорвётся)",
  "💋 Whom do you visit tonight? (their action will fail)",
  "💋 Ու՞մ մոտ ես գնում այս գիշեր (նրա գործողությունը կխափանվի)՝")
_("prompt_bodyguard", "🛡 Кого охраняешь?", "🛡 Whom do you guard?", "🛡 Ում ես պաշտպանում՝")

_("roles_head", "🎭 <b>Роли {bot}</b>", "🎭 <b>{bot} roles</b>", "🎭 <b>{bot}-ի դերերը</b>")

# ================================================================ правила
_("rules",
  "📖 <b>Правила {bot}</b>\n\n"
  "Мирные хотят найти и казнить мафию, мафия — перебить мирных. Одиночки (маньяк, шут) играют сами за себя.\n\n"
  "🌙 <b>Ночь:</b> мафия выбирает жертву, доктор лечит, комиссар проверяет, любовница срывает чьё-то действие, "
  "телохранитель закрывает игрока собой, маньяк убивает.\n"
  "☀️ <b>День:</b> все обсуждают (пиши прямо боту — сообщения увидят все за столом).\n"
  "🗳 <b>Голосование:</b> больше всех голосов — казнь. При ничьей казни нет.\n\n"
  "👥 Игроков: {mn}–{mx}. Роли открываются по мере роста стола: {unlock}. "
  "Команда мафии — примерно треть стола, одиночки играют сами за себя.\n\n"
  "🏆 <b>Рейтинг</b> считается за задания:\n"
  "• победа +{win}, участие +{play}\n"
  "• убийство +{kill}, спасение +{save}, находка мафии +{find}\n"
  "• закрыл собой +{guard}, сорвал действие +{block}, верный голос против мафии/маньяка +{vote}\n\n"
  "🪙 <b>Монеты:</b> участие +{cplay}, победа +{cwin}, каждое задание +{ctask}. "
  "Тратятся в магазине 🛒 (VIP, билеты на стол, титулы, бусты).",
  "📖 <b>{bot} rules</b>\n\n"
  "Civilians want to find and execute the mafia; the mafia wants to wipe out the civilians. Solo roles (maniac, jester) play for themselves.\n\n"
  "🌙 <b>Night:</b> the mafia picks a victim, the doctor heals, the sheriff investigates, the courtesan blocks someone's action, "
  "the bodyguard shields a player, the maniac kills.\n"
  "☀️ <b>Day:</b> everyone discusses (write straight to the bot — everyone at the table will see it).\n"
  "🗳 <b>Vote:</b> the most votes means execution. A tie means no execution.\n\n"
  "👥 Players: {mn}–{mx}. Roles unlock as the table grows: {unlock}. "
  "The mafia team is about a third of the table; solo roles play for themselves.\n\n"
  "🏆 <b>Rating</b> comes from tasks:\n"
  "• win +{win}, participation +{play}\n"
  "• kill +{kill}, save +{save}, mafia found +{find}\n"
  "• shielded someone +{guard}, blocked an action +{block}, correct vote against mafia/maniac +{vote}\n\n"
  "🪙 <b>Coins:</b> participation +{cplay}, win +{cwin}, each task +{ctask}. "
  "Spend them in the shop 🛒 (VIP, table tickets, titles, boosts).",
  "📖 <b>{bot}-ի կանոնները</b>\n\n"
  "Խաղաղ քաղաքացիները ուզում են գտնել և մահապատժի ենթարկել մաֆիային, մաֆիան՝ ոչնչացնել խաղաղներին։ "
  "Միայնակ դերերը (մանիակ, խեղկատակ) խաղում են միայն իրենց համար։\n\n"
  "🌙 <b>Գիշեր.</b> մաֆիան ընտրում է զոհ, բժիշկը բուժում է, կոմիսարը ստուգում է, սիրուհին խափանում է ինչ-որ մեկի գործողությունը, "
  "թիկնապահը փակում է խաղացողին իր մարմնով, մանիակը սպանում է։\n"
  "☀️ <b>Օր.</b> բոլորը քննարկում են (գրիր անմիջապես բոտին՝ սեղանի բոլոր մասնակիցները կտեսնեն)։\n"
  "🗳 <b>Քվեարկություն.</b> ամենաշատ ձայն ստացածը մահապատժի է ենթարկվում։ Հավասարության դեպքում մահապատիժ չկա։\n\n"
  "👥 Խաղացողներ՝ {mn}–{mx}։ Դերերը բացվում են սեղանի մեծանալուն զուգընթաց՝ {unlock}։ "
  "Մաֆիայի թիմը սեղանի մոտավորապես մեկ երրորդն է, միայնակ դերերը խաղում են իրենց համար։\n\n"
  "🏆 <b>Վարկանիշը</b> հաշվվում է առաջադրանքների համար՝\n"
  "• հաղթանակ +{win}, մասնակցություն +{play}\n"
  "• սպանություն +{kill}, փրկություն +{save}, մաֆիայի հայտնաբերում +{find}\n"
  "• մարմնով փակել +{guard}, գործողություն խափանել +{block}, ճիշտ ձայն մաֆիայի/մանիակի դեմ +{vote}\n\n"
  "🪙 <b>Մետաղադրամներ.</b> մասնակցություն +{cplay}, հաղթանակ +{cwin}, յուրաքանչյուր առաջադրանք +{ctask}։ "
  "Ծախսվում են խանութում 🛒 (VIP, սեղանի տոմսեր, տիտղոսներ, բուստեր)։")

# ================================================================ топ и профиль
_("top_all", "🏆 <b>Рейтинг {bot}</b>", "🏆 <b>{bot} rating</b>", "🏆 <b>{bot}-ի վարկանիշը</b>")
_("top_day", "📅 <b>Топ дня</b>", "📅 <b>Top of the day</b>", "📅 <b>Օրվա թոփ</b>")
_("top_week", "🗓 <b>Топ недели</b>", "🗓 <b>Top of the week</b>", "🗓 <b>Շաբաթվա թոփ</b>")
_("top_empty", "Пока пусто — сыграй первую партию!", "Nothing yet — play the first match!",
  "Առայժմ դատարկ է․ խաղա առաջին պարտիան։")
_("top_note", "<i>победы/игры. Очки даются за задания в партии.</i>",
  "<i>wins/games. Points are earned for tasks in a match.</i>",
  "<i>հաղթանակներ/խաղեր։ Միավորները տրվում են խաղի առաջադրանքների համար։</i>")
_("top_prizes", "🎁 Призы: {prizes}\n⏳ Сброс через {left}", "🎁 Prizes: {prizes}\n⏳ Resets in {left}",
  "🎁 Մրցանակներ՝ {prizes}\n⏳ Վերանայվում է {left}-ից")
_("top_week_vip", "👑 Победитель недели получает ещё VIP на {d} дн.",
  "👑 The weekly winner also gets {d} days of VIP.",
  "👑 Շաբաթվա հաղթողը ստանում է նաև VIP {d} օրով։")
_("time_hm", "{h}ч {m}м", "{h}h {m}m", "{h}ժ {m}ր")
_("time_d", "{d}д", "{d}d", "{d}օ")
_("you", "Ты", "You", "Դու")
_("p_rank", "🏅 Звание: {rank}", "🏅 Rank: {rank}", "🏅 Կոչում՝ {rank}")
_("p_points", "⭐ Очки: <b>{pts}</b>", "⭐ Points: <b>{pts}</b>", "⭐ Միավորներ՝ <b>{pts}</b>")
_("p_place", "(место #{place} из {total})", "(rank #{place} of {total})", "(#{place} տեղ {total}-ից)")
_("p_games", "🎮 Игр: {g} · 🏆 Побед: {w} ({wr}%)", "🎮 Games: {g} · 🏆 Wins: {w} ({wr}%)",
  "🎮 Խաղեր՝ {g} · 🏆 Հաղթանակներ՝ {w} ({wr}%)")
_("p_wallet", "🪙 Монеты: <b>{coins}</b> · 🎫 Билеты: <b>{tickets}</b>", "🪙 Coins: <b>{coins}</b> · 🎫 Tickets: <b>{tickets}</b>",
  "🪙 Մետաղադրամներ՝ <b>{coins}</b> · 🎫 Տոմսեր՝ <b>{tickets}</b>")
_("p_vip", "👑 VIP: ещё {days} дн.", "👑 VIP: {days} d. left", "👑 VIP՝ ևս {days} օր")
_("p_trial", "🎁 Бесплатные столы: ещё {days} дн.", "🎁 Free tables: {days} d. left", "🎁 Անվճար սեղաններ՝ ևս {days} օր")
_("p_boost", "🚀 Буст монет ×2: ещё {n} игр", "🚀 Coin boost ×2: {n} games left", "🚀 Մետաղադրամների բուստ ×2՝ ևս {n} խաղ")
_("p_title", "🏷 Титул: {title}", "🏷 Title: {title}", "🏷 Տիտղոս՝ {title}")
_("p_refs", "🤝 Приглашено друзей: {n}", "🤝 Friends invited: {n}", "🤝 Հրավիրված ընկերներ՝ {n}")
_("p_tasks", "<b>Задания:</b>", "<b>Tasks:</b>", "<b>Առաջադրանքներ՝</b>")

# ================================================================ лобби и столы
_("lobby_head", "🎲 <b>Лобби</b>\nОткрытых столов: {open}\nИдут игры: {running}",
  "🎲 <b>Lobby</b>\nOpen tables: {open}\nGames running: {running}",
  "🎲 <b>Լոբբի</b>\nԲաց սեղաններ՝ {open}\nԸնթացիկ խաղեր՝ {running}")
_("lobby_pick", "Выбери стол или создай свой.", "Pick a table or create your own.", "Ընտրիր սեղան կամ ստեղծիր քոնը։")
_("lobby_none", "Свободных столов нет — создай свой!", "No free tables — create your own!",
  "Ազատ սեղաններ չկան․ ստեղծիր քոնը։")
_("table_view",
  "🪑 <b>Стол #{id}</b> {flag} {lname}\nИгроков: {n}/{mx} (минимум {mn})\n\n{names}\n\n"
  "Пока ждёте — пишите сообщения боту, их увидят все за столом.\nИгру начинает ведущий стола 👑.",
  "🪑 <b>Table #{id}</b> {flag} {lname}\nPlayers: {n}/{mx} (minimum {mn})\n\n{names}\n\n"
  "While you wait, write to the bot — everyone at the table will see it.\nThe host 👑 starts the game.",
  "🪑 <b>Սեղան #{id}</b> {flag} {lname}\nԽաղացողներ՝ {n}/{mx} (նվազագույնը {mn})\n\n{names}\n\n"
  "Սպասելիս գրեք բոտին, սեղանի բոլոր մասնակիցները կտեսնեն։\nԽաղը սկսում է սեղանի վարողը 👑։")
_("already_seated", "Ты уже за столом.", "You are already at a table.", "Դու արդեն սեղանի շուրջ ես։")
_("already_seated_leave", "Ты уже за столом. Сначала выйди.", "You are already at a table. Leave it first.",
  "Դու արդեն սեղանի շուրջ ես։ Սկզբում դուրս եկ։")
_("choose_table_lang",
  "🌐 <b>Язык стола</b>\nВсе игровые сообщения за этим столом будут на выбранном языке.",
  "🌐 <b>Table language</b>\nAll game messages at this table will be in the chosen language.",
  "🌐 <b>Սեղանի լեզուն</b>\nԱյս սեղանի շուրջ խաղի բոլոր հաղորդագրությունները կլինեն ընտրված լեզվով։")
_("no_ticket",
  "🎫 <b>Нужен билет на стол</b>\nБесплатные {days} дня закончились. Билет можно получить:\n"
  "• пригласив друзей 🤝\n• купив в магазине за монеты 🛒\n• с промокодом 🎟\n• ежедневным бонусом (каждый 7-й день)\n\n"
  "С 👑 VIP столы всегда бесплатные. Присоединяться к чужим столам можно без билета.",
  "🎫 <b>You need a table ticket</b>\nThe free {days} days are over. You can get a ticket by:\n"
  "• inviting friends 🤝\n• buying it in the shop for coins 🛒\n• using a promo code 🎟\n• daily bonus (every 7th day)\n\n"
  "With 👑 VIP, tables are always free. Joining other people's tables needs no ticket.",
  "🎫 <b>Սեղանի տոմս է պետք</b>\nԱնվճար {days} օրը ավարտվել է։ Տոմս կարելի է ստանալ՝\n"
  "• ընկերներին հրավիրելով 🤝\n• խանութում մետաղադրամներով գնելով 🛒\n• պրոմոկոդով 🎟\n• օրվա բոնուսով (յուրաքանչյուր 7-րդ օրը)\n\n"
  "👑 VIP-ի դեպքում սեղանները միշտ անվճար են։ Ուրիշների սեղաններին միանալու համար տոմս պետք չէ։")
_("no_ticket_short", "Нужен билет на стол.", "You need a table ticket.", "Սեղանի տոմս է պետք։")
_("created_admin", "Стол создан!", "Table created!", "Սեղանը ստեղծվեց։")
_("created_vip", "Стол создан (VIP — бесплатно)!", "Table created (VIP — free)!", "Սեղանը ստեղծվեց (VIP՝ անվճար)։")
_("created_trial", "Стол создан (бесплатный период)!", "Table created (free period)!", "Սեղանը ստեղծվեց (անվճար շրջան)։")
_("created_ticket", "Стол создан! Списан 1 билет 🎫", "Table created! 1 ticket 🎫 spent", "Սեղանը ստեղծվեց։ Ծախսվեց 1 տոմս 🎫")
_("table_gone", "Стол закрыт или игра уже идёт.", "The table is closed or the game has started.",
  "Սեղանը փակ է կամ խաղը արդեն սկսվել է։")
_("table_full", "За столом нет мест.", "The table is full.", "Սեղանի շուրջ տեղ չկա։")
_("seated", "Ты за столом! Язык игры: {flag}", "You are seated! Game language: {flag}", "Դու սեղանի շուրջ ես։ Խաղի լեզուն՝ {flag}")
_("cant_leave", "Из начатой игры выйти нельзя.", "You cannot leave a game in progress.", "Սկսված խաղից դուրս գալ չի կարելի։")
_("left", "Ты вышел.", "You left.", "Դու դուրս եկար։")
_("already_started", "Игра уже началась.", "The game has already started.", "Խաղը արդեն սկսվել է։")
_("only_host", "Начать может только ведущий стола.", "Only the host can start.", "Սկսել կարող է միայն սեղանի վարողը։")
_("need_min", "Нужно минимум {mn} игроков.", "At least {mn} players are needed.", "Պետք է առնվազն {mn} խաղացող։")
_("server_full", "Сейчас идёт максимум игр. Попробуй через минуту.", "The maximum number of games is running. Try again in a minute.",
  "Այս պահին անցկացվում է խաղերի առավելագույն քանակը։ Փորձիր մի րոպեից։")

# ================================================================ ход игры
_("game_started", "🎭 <b>Стол #{id}: игра началась!</b> Игроков: {n}. Роль — в сообщении ниже.",
  "🎭 <b>Table #{id}: the game has started!</b> Players: {n}. Your role is in the message below.",
  "🎭 <b>Սեղան #{id}․ խաղը սկսվեց։</b> Խաղացողներ՝ {n}։ Դերդ ներքևի հաղորդագրության մեջ է։")
_("your_role", "Твоя роль: <b>{role}</b>\n{hint}", "Your role: <b>{role}</b>\n{hint}", "Քո դերը՝ <b>{role}</b>\n{hint}")
_("all_mafia", "Вся мафия: {names}", "All the mafia: {names}", "Ամբողջ մաֆիան՝ {names}")
_("timer", "⏱ Осталось: <b>{s} сек</b>", "⏱ Time left: <b>{s} s</b>", "⏱ Մնաց՝ <b>{s} վրկ</b>")
_("timer_done", "⏱ Этап завершён", "⏱ Stage over", "⏱ Փուլը ավարտվեց")
_("night_head", "🌙 <b>Ночь.</b> Город засыпает.", "🌙 <b>Night.</b> The city falls asleep.", "🌙 <b>Գիշեր։</b> Քաղաքը քնում է։")
_("you_out_watch", "☠️ Ты выбыл и наблюдаешь.", "☠️ You are out and just watching.", "☠️ Դու դուրս ես մնացել և դիտում ես։")
_("sleeping", "Ты спишь. Дождись утра.", "You are asleep. Wait for morning.", "Դու քնած ես։ Սպասիր առավոտին։")
_("choice_made", "✅ Выбор сделан: {name}", "✅ Choice made: {name}", "✅ Ընտրությունը կատարված է՝ {name}")
_("mafia_mates", "Мафия: {mates}\n(Пиши сообщения — их увидит только мафия.)",
  "Mafia: {mates}\n(Write messages — only the mafia will see them.)",
  "Մաֆիա՝ {mates}\n(Գրիր հաղորդագրություններ․ դրանք կտեսնի միայն մաֆիան։)")
_("mate_chose", "🔪 {who} выбрал жертву: {target}", "🔪 {who} chose a victim: {target}", "🔪 {who}-ը ընտրեց զոհին՝ {target}")
_("blocked_msg", "💋 Эту ночь тебя отвлекли — твоё действие не сработало.",
  "💋 You were distracted tonight — your action failed.", "💋 Այս գիշեր քեզ շեղեցին․ գործողությունդ չաշխատեց։")
_("verdict_mafia", "🔪 МАФИЯ", "🔪 MAFIA", "🔪 ՄԱՖԻԱ")
_("verdict_clean", "👤 не мафия", "👤 not mafia", "👤 ոչ մաֆիա")
_("check_result", "🕵️ Проверка: {name} — <b>{verdict}</b>", "🕵️ Check: {name} — <b>{verdict}</b>", "🕵️ Ստուգում՝ {name} — <b>{verdict}</b>")
_("morning", "☀️ <b>Наступает утро.</b>", "☀️ <b>Morning comes.</b>", "☀️ <b>Առավոտ է։</b>")
_("guard_died", "🛡 {name} ({role}) закрыл собой жертву и погиб.", "🛡 {name} ({role}) shielded the victim and died.",
  "🛡 {name}-ը ({role}) իր մարմնով փակեց զոհին և զոհվեց։")
_("killed", "☠️ Этой ночью убит {name} ({role}).", "☠️ {name} ({role}) was killed tonight.", "☠️ Այս գիշեր սպանվեց {name}-ը ({role})։")
_("foiled_all", "Покушение сорвано — никто не погиб.", "The attack was foiled — nobody died.", "Մահափորձը խափանվեց․ ոչ ոք չմահացավ։")
_("quiet_night", "Ночь прошла тихо.", "The night was quiet.", "Գիշերը անցավ հանգիստ։")
_("foiled_more", "Ещё одно покушение этой ночью сорвалось.", "Another attempt failed tonight.", "Այս գիշեր ևս մեկ մահափորձ խափանվեց։")
_("time_over", "Время вышло или выбор уже сделан.", "Time is up or the choice is already made.", "Ժամանակը սպառվեց կամ ընտրությունը արդեն կատարված է։")
_("cant_pick", "Этого игрока выбрать нельзя.", "You cannot choose this player.", "Այս խաղացողին ընտրել չի կարելի։")
_("choice_accepted", "Выбор принят.", "Choice accepted.", "Ընտրությունը ընդունվեց։")
_("day_head", "☀️ <b>День {n}. Обсуждение</b>", "☀️ <b>Day {n}. Discussion</b>", "☀️ <b>Օր {n}։ Քննարկում</b>")
_("alive_list", "Живые игроки:\n{alive}", "Players alive:\n{alive}", "Կենդանի խաղացողներ՝\n{alive}")
_("write_hint", "Пиши сообщения боту — их увидят все за столом.", "Write to the bot — everyone at the table will see it.",
  "Գրիր բոտին․ սեղանի բոլոր մասնակիցները կտեսնեն։")
_("you_ready", "✅ Ты готов голосовать.", "✅ You are ready to vote.", "✅ Դու պատրաստ ես քվեարկելու։")
_("ready_count", "Готовы к голосованию: {a}/{b}", "Ready to vote: {a}/{b}", "Քվեարկության պատրաստ են՝ {a}/{b}")
_("unavailable", "Недоступно.", "Unavailable.", "Անհասանելի է։")
_("accepted", "Принято.", "Accepted.", "Ընդունվեց։")
_("vote_head", "🗳 <b>Голосование.</b> Кого казнить?", "🗳 <b>Vote.</b> Whom to execute?", "🗳 <b>Քվեարկություն։</b> Ում մահապատժի ենթարկել՝")
_("your_vote", "Твой голос: <b>{who}</b> (можно изменить)", "Your vote: <b>{who}</b> (you can change it)",
  "Քո ձայնը՝ <b>{who}</b> (կարելի է փոխել)")
_("nobody", "никого", "nobody", "ոչ ոք")
_("voted_count", "Проголосовало: {a}/{b}", "Voted: {a}/{b}", "Քվեարկել են՝ {a}/{b}")
_("vote_split", "🤝 Мнения разделились — никого не казнили.", "🤝 Opinions are split — nobody was executed.",
  "🤝 Կարծիքները բաժանվեցին․ ոչ ոք մահապատժի չենթարկվեց։")
_("executed", "⚖️ Город казнил {name} ({role}).", "⚖️ The town executed {name} ({role}).", "⚖️ Քաղաքը մահապատժի ենթարկեց {name}-ին ({role})։")
_("votes_hdr", "<b>Голоса:</b>", "<b>Votes:</b>", "<b>Ձայները՝</b>")
_("vote_closed", "Голосование закрыто.", "Voting is closed.", "Քվեարկությունը փակ է։")
_("out_no_vote", "Выбывшие не голосуют.", "Eliminated players cannot vote.", "Դուրս մնացած խաղացողները չեն քվեարկում։")
_("cant_vote_him", "Нельзя голосовать за этого игрока.", "You cannot vote for this player.", "Այս խաղացողի օգտին քվեարկել չի կարելի։")
_("night_silent", "🌙 Ночью все молчат.", "🌙 Everybody is silent at night.", "🌙 Գիշերը բոլորը լռում են։")
_("out_silent", "☠️ Выбывшие игроки молчат.", "☠️ Eliminated players stay silent.", "☠️ Դուրս մնացած խաղացողները լռում են։")

# ================================================================ итоги
_("win_town", "🏆 Победили мирные жители!", "🏆 The civilians win!", "🏆 Հաղթեցին խաղաղ քաղաքացիները։")
_("win_mafia", "🏆 Победила мафия!", "🏆 The mafia wins!", "🏆 Հաղթեց մաֆիան։")
_("win_maniac", "🏆 Победил маньяк-одиночка!", "🏆 The lone maniac wins!", "🏆 Հաղթեց մենակ մանիակը։")
_("win_draw", "🤝 Ничья.", "🤝 Draw.", "🤝 Ոչ-ոքի։")
_("reason_idle", "Слишком долго никто не погибал.", "Nobody died for too long.", "Չափազանց երկար ոչ ոք չմահացավ։")
_("reason_rounds", "Достигнут лимит раундов.", "Round limit reached.", "Հասել է փուլերի սահմանաչափը։")
_("roles_hdr", "<b>Роли:</b>", "<b>Roles:</b>", "<b>Դերերը՝</b>")
_("points_hdr", "<b>Награды за игру:</b>", "<b>Rewards for the match:</b>", "<b>Խաղի պարգևները՝</b>")
_("game_error", "⚠️ В игре произошла ошибка, стол закрыт. Напиши /start.", "⚠️ A game error occurred, the table is closed. Send /start.",
  "⚠️ Խաղի ընթացքում սխալ տեղի ունեցավ, սեղանը փակվեց։ Գրիր /start։")
_("news_stats", "👥 Игроков: {n} · 🔁 Раундов: {r}", "👥 Players: {n} · 🔁 Rounds: {r}", "👥 Խաղացողներ՝ {n} · 🔁 Փուլեր՝ {r}")
_("news_mvp", "⭐ MVP партии: {name} (+{pts})", "⭐ Match MVP: {name} (+{pts})", "⭐ Խաղի MVP՝ {name} (+{pts})")
_("lobby_closed", "⌛ Стол #{id} закрыт из-за неактивности. Напиши /start.", "⌛ Table #{id} was closed due to inactivity. Send /start.",
  "⌛ Սեղան #{id}-ը փակվեց անգործության պատճառով։ Գրիր /start։")

# ================================================================ магазин
_("shop_head", "🛒 <b>Магазин</b>\n🪙 Монеты: <b>{coins}</b> · 🎫 Билеты: <b>{tickets}</b>\n\nМонеты зарабатываются в партиях: участие, победа и задания.",
  "🛒 <b>Shop</b>\n🪙 Coins: <b>{coins}</b> · 🎫 Tickets: <b>{tickets}</b>\n\nCoins are earned in matches: participation, wins and tasks.",
  "🛒 <b>Խանութ</b>\n🪙 Մետաղադրամներ՝ <b>{coins}</b> · 🎫 Տոմսեր՝ <b>{tickets}</b>\n\nՄետաղադրամները վաստակվում են պարտիաներում՝ մասնակցության, հաղթանակի և առաջադրանքների համար։")
_("cat_vip", "👑 VIP", "👑 VIP", "👑 VIP")
_("cat_tickets", "🎫 Билеты", "🎫 Tickets", "🎫 Տոմսեր")
_("cat_boost", "🚀 Бусты", "🚀 Boosts", "🚀 Բուստեր")
_("cat_titles", "🏷 Титулы", "🏷 Titles", "🏷 Տիտղոսներ")
_("shopdesc_vip",
  "👑 <b>VIP</b>\n• столы всегда бесплатные\n• +{bonus}% монет за игры\n• бонус дня ×2\n• значок ⭐ рядом с именем\n\n🪙 У тебя: <b>{coins}</b>",
  "👑 <b>VIP</b>\n• tables are always free\n• +{bonus}% coins from games\n• daily bonus ×2\n• a ⭐ badge next to your name\n\n🪙 You have: <b>{coins}</b>",
  "👑 <b>VIP</b>\n• սեղանները միշտ անվճար են\n• +{bonus}% մետաղադրամ խաղերից\n• օրվա բոնուս ×2\n• ⭐ նշան անվանդ կողքին\n\n🪙 Քեզ մոտ՝ <b>{coins}</b>")
_("shopdesc_tickets",
  "🎫 <b>Билеты на стол</b>\nОдин билет = один открытый стол. Если стол закрылся, не начав игру, билет возвращается.\n\n🪙 У тебя: <b>{coins}</b> · 🎫 <b>{tickets}</b>",
  "🎫 <b>Table tickets</b>\nOne ticket = one table opened. If the table closes without starting a game, the ticket is refunded.\n\n🪙 You have: <b>{coins}</b> · 🎫 <b>{tickets}</b>",
  "🎫 <b>Սեղանի տոմսեր</b>\nՄեկ տոմս = մեկ բացված սեղան։ Եթե սեղանը փակվի առանց խաղ սկսելու, տոմսը վերադարձվում է։\n\n🪙 Քեզ մոտ՝ <b>{coins}</b> · 🎫 <b>{tickets}</b>")
_("shopdesc_boost",
  "🚀 <b>Бусты</b>\nМонеты за партию ×2 на несколько игр.\n\n🪙 У тебя: <b>{coins}</b>",
  "🚀 <b>Boosts</b>\nCoins per match ×2 for several games.\n\n🪙 You have: <b>{coins}</b>",
  "🚀 <b>Բուստեր</b>\nՄետաղադրամները պարտիայի համար ×2 մի քանի խաղով։\n\n🪙 Քեզ մոտ՝ <b>{coins}</b>")
_("shopdesc_titles",
  "🏷 <b>Титулы</b>\nКупленный титул показывается рядом с твоим именем в рейтинге и за столами.\n\n🪙 У тебя: <b>{coins}</b>",
  "🏷 <b>Titles</b>\nA purchased title is shown next to your name in rankings and at tables.\n\n🪙 You have: <b>{coins}</b>",
  "🏷 <b>Տիտղոսներ</b>\nԳնված տիտղոսը երևում է անվանդ կողքին վարկանիշում և սեղանների շուրջ։\n\n🪙 Քեզ մոտ՝ <b>{coins}</b>")
_("item_vip7", "👑 VIP · 7 дней", "👑 VIP · 7 days", "👑 VIP · 7 օր")
_("item_vip30", "👑 VIP · 30 дней", "👑 VIP · 30 days", "👑 VIP · 30 օր")
_("item_t1", "🎫 1 билет", "🎫 1 ticket", "🎫 1 տոմս")
_("item_t5", "🎫 5 билетов", "🎫 5 tickets", "🎫 5 տոմս")
_("item_b5", "🚀 Буст ×2 на 5 игр", "🚀 Boost ×2 for 5 games", "🚀 Բուստ ×2՝ 5 խաղով")
_("tn_cool", "Крутой", "Cool", "Կուլ")
_("tn_eagle", "Орёл", "Eagle", "Արծիվ")
_("tn_joker", "Джокер", "Joker", "Ջոկեր")
_("tn_gent", "Джентльмен", "Gentleman", "Ջենթլմեն")
_("tn_shadow", "Тень", "Shadow", "Ստվեր")
_("tn_wolf", "Волк", "Wolf", "Գայլ")
_("tn_diamond", "Бриллиант", "Diamond", "Ադամանդ")
_("tn_legend", "Легенда", "Legend", "Լեգենդ")
_("equip", "надеть", "equip", "կրել")
_("equipped", "Титул изменён.", "Title changed.", "Տիտղոսը փոխվեց։")
_("already_owned", "Это у тебя уже есть.", "You already own this.", "Սա քեզ մոտ արդեն կա։")
_("not_enough", "Не хватает {need} 🪙", "You need {need} more 🪙", "Պակասում է {need} 🪙")
_("bought", "✅ Куплено: {item}", "✅ Purchased: {item}", "✅ Գնված է՝ {item}")

# ================================================================ бонус дня
_("daily_ok", "🎁 Бонус дня: +{coins} 🪙\nСерия: {streak} дн. подряд. Заходи завтра — награда растёт!",
  "🎁 Daily bonus: +{coins} 🪙\nStreak: {streak} days in a row. Come back tomorrow — the reward grows!",
  "🎁 Օրվա բոնուս՝ +{coins} 🪙\nՇարք՝ {streak} օր անընդմեջ։ Եկ վաղը՝ պարգևը աճում է։")
_("daily_ticket", "🎫 За 7-й день серии — ещё +1 билет!", "🎫 For the 7th day in a row — +1 ticket!", "🎫 Շարքի 7-րդ օրվա համար՝ ևս +1 տոմս։")
_("daily_done", "Сегодня бонус уже получен. Серия: {streak} дн. Приходи завтра!", "Today's bonus is already claimed. Streak: {streak} days. Come back tomorrow!",
  "Այսօրվա բոնուսը արդեն ստացված է։ Շարք՝ {streak} օր։ Եկ վաղը։")

# ================================================================ рефералы
_("ref_text",
  "🤝 <b>Приглашай друзей</b>\n\nТвоя ссылка:\n{link}\n\n"
  "Когда друг сыграет первую партию, ты получишь 🎫 +{tickets} билет на стол и 🪙 +{coins}. "
  "Друг получит 🪙 +{welcome} и {days} дня бесплатных столов.\n\n"
  "✅ Засчитано: <b>{done}</b> · ⏳ Ждём первую игру: {pending}\n🎫 Билетов у тебя: <b>{have}</b>\n\n"
  "<b>Награды за число друзей:</b>\n{milestones}",
  "🤝 <b>Invite friends</b>\n\nYour link:\n{link}\n\n"
  "When a friend plays their first match, you get 🎫 +{tickets} table ticket and 🪙 +{coins}. "
  "Your friend gets 🪙 +{welcome} and {days} days of free tables.\n\n"
  "✅ Counted: <b>{done}</b> · ⏳ Waiting for a first game: {pending}\n🎫 Your tickets: <b>{have}</b>\n\n"
  "<b>Rewards for the number of friends:</b>\n{milestones}",
  "🤝 <b>Հրավիրիր ընկերներին</b>\n\nՔո հղումը՝\n{link}\n\n"
  "Երբ ընկերդ խաղա իր առաջին պարտիան, դու կստանաս 🎫 +{tickets} սեղանի տոմս և 🪙 +{coins}։ "
  "Ընկերդ կստանա 🪙 +{welcome} և {days} օր անվճար սեղաններ։\n\n"
  "✅ Հաշվարկված է՝ <b>{done}</b> · ⏳ Սպասում ենք առաջին խաղին՝ {pending}\n🎫 Քո տոմսերը՝ <b>{have}</b>\n\n"
  "<b>Պարգևներ ընկերների քանակի համար՝</b>\n{milestones}")
_("ref_share", "Играй со мной в {bot}!", "Play {bot} with me!", "Խաղա՛ ինձ հետ {bot}-ում։")
_("ref_done", "🤝 {name} сыграл первую партию по твоей ссылке: +{tickets} 🎫 и +{coins} 🪙",
  "🤝 {name} played their first match via your link: +{tickets} 🎫 and +{coins} 🪙",
  "🤝 {name}-ը խաղաց իր առաջին պարտիան քո հղումով՝ +{tickets} 🎫 և +{coins} 🪙")
_("ref_milestone", "🎉 Приглашено друзей: {total}! Бонус: {reward}", "🎉 Friends invited: {total}! Bonus: {reward}",
  "🎉 Հրավիրված ընկերներ՝ {total}։ Բոնուս՝ {reward}")

# ================================================================ награды и промокоды
_("rw_coins", "+{v} 🪙", "+{v} 🪙", "+{v} 🪙")
_("rw_vip", "👑 VIP на {v} дн.", "👑 VIP for {v} days", "👑 VIP {v} օրով")
_("rw_tickets", "🎫 +{v} билет(ов)", "🎫 +{v} ticket(s)", "🎫 +{v} տոմս")
_("rw_boost", "🚀 Буст ×2 на {v} игр", "🚀 Boost ×2 for {v} games", "🚀 Բուստ ×2՝ {v} խաղով")
_("rw_title", "🏷 титул {v}", "🏷 title {v}", "🏷 տիտղոս {v}")
_("promo_ask", "🎟 Отправь промокод одним сообщением.", "🎟 Send the promo code in one message.", "🎟 Ուղարկիր պրոմոկոդը մեկ հաղորդագրությամբ։")
_("promo_ok", "🎉 Промокод активирован!\nНаграда: {reward}", "🎉 Promo code activated!\nReward: {reward}", "🎉 Պրոմոկոդը ակտիվացվեց։\nՊարգև՝ {reward}")
_("promo_unknown", "❌ Такого промокода нет.", "❌ No such promo code.", "❌ Այդպիսի պրոմոկոդ չկա։")
_("promo_expired", "⌛ Срок действия промокода истёк.", "⌛ This promo code has expired.", "⌛ Պրոմոկոդի ժամկետը լրացել է։")
_("promo_used_up", "⛔ Промокод уже использован максимальное число раз.", "⛔ This promo code has reached its usage limit.",
  "⛔ Պրոմոկոդը օգտագործվել է առավելագույն քանակով։")
_("promo_already", "Ты уже активировал этот промокод.", "You have already used this promo code.", "Դու արդեն ակտիվացրել ես այս պրոմոկոդը։")
_("promo_ratelimit", "Слишком много неверных попыток. Попробуй через 10 минут.", "Too many wrong attempts. Try again in 10 minutes.",
  "Չափազանց շատ սխալ փորձեր։ Փորձիր 10 րոպեից։")
_("gift", "🎁 Администратор выдал тебе: {reward}", "🎁 The admin gave you: {reward}", "🎁 Ադմինը քեզ տվեց՝ {reward}")

# ================================================================ периоды (топ дня/недели)
_("period_won", "🏆 Ты занял(а) {place} место в «{kind}» ({pts} ⭐)!\nПриз: +{coins} 🪙{vip}",
  "🏆 You took place {place} in “{kind}” ({pts} ⭐)!\nPrize: +{coins} 🪙{vip}",
  "🏆 Դու զբաղեցրիր {place}-րդ տեղը «{kind}»-ում ({pts} ⭐)։\nՄրցանակ՝ +{coins} 🪙{vip}")
_("period_vip", " и 👑 VIP на {d} дн.", " and 👑 VIP for {d} days", " և 👑 VIP {d} օրով")

_("vote_accepted", "Голос принят.", "Vote accepted.", "Ձայնը ընդունվեց։")

# ================================================================ топ месяца / канал
_("tab_month", "📆 Месяц", "📆 Month", "📆 Ամիս")
_("top_month", "📆 <b>Топ месяца</b>", "📆 <b>Top of the month</b>", "📆 <b>Ամսվա թոփ</b>")
_("top_month_vip", "👑 Победитель месяца получает ещё VIP на {d} дн.",
  "👑 The winner of the month also gets VIP for {d} days.", "👑 Ամսվա հաղթողը ստանում է նաև VIP {d} օրով։")
_("ch_players", "👥 Играли: {n}", "👥 Players: {n}", "👥 Խաղացին՝ {n}")
_("ch_prizes", "🎁 Призы топ-3 уже зачислены победителям.", "🎁 Top-3 prizes have been credited.",
  "🎁 Թոփ-3-ի մրցանակներն արդեն փոխանցված են հաղթողներին։")
_("ch_alltime", "🏛 <b>Зал славы — топ за всё время</b>", "🏛 <b>Hall of fame — all-time top</b>",
  "🏛 <b>Փառքի սրահ — թոփ բոլոր ժամանակների</b>")
_("ch_card", "{emoji} <b>{name}</b> получил(а) коллекционную карту «{card}» #{serial:03d}/{supply}!\nОсталось в тираже: {left}",
  "{emoji} <b>{name}</b> got the collectible card “{card}” #{serial:03d}/{supply}!\nLeft in this edition: {left}",
  "{emoji} <b>{name}</b>-ը ստացավ «{card}» հավաքածուի քարտը #{serial:03d}/{supply}։\nՏպաքանակում մնաց՝ {left}")
_("vip_forever", "👑 VIP навсегда", "👑 VIP forever", "👑 VIP ընդմիշտ")

# ================================================================ кристаллы и коллекция
_("btn_vault", "💠 Кристаллы и коллекция", "💠 Crystals & collection", "💠 Բյուրեղներ և հավաքածու")
_("btn_topup", "💳 Пополнить кристаллы", "💳 Top up crystals", "💳 Լիցքավորել բյուրեղները")
_("btn_cards", "🃏 Коллекционные карты", "🃏 Collectible cards", "🃏 Հավաքածուի քարտեր")
_("btn_mycards", "🎴 Мои карты", "🎴 My cards", "🎴 Իմ քարտերը")
_("btn_exchange", "🔁 Обменять на монеты", "🔁 Exchange for coins", "🔁 Փոխանակել մետաղադրամի")
_("btn_vault_back", "⬅️ Кристаллы", "⬅️ Crystals", "⬅️ Բյուրեղներ")
_("btn_pay", "💳 Оплатить {amount} $ в @CryptoBot", "💳 Pay {amount} $ in @CryptoBot", "💳 Վճարել {amount} $ @CryptoBot-ում")
_("btn_check", "✅ Я оплатил — проверить", "✅ I paid — check", "✅ Վճարեցի — ստուգել")
_("btn_buy_card", "Купить за {price} 💠", "Buy for {price} 💠", "Գնել {price} 💠-ով")
_("vault_head",
  "💠 <b>Кристаллы</b> — премиум-валюта {bot}.\n"
  "Покупаются только за реальные деньги через @CryptoBot (USDT, TON, BTC и др.).\n"
  "За кристаллы — <b>коллекционные карты</b> с ограниченным тиражом и сильными способностями в игре.\n\n"
  "💠 У тебя: <b>{gems}</b> · 🃏 карт: <b>{cards}</b>",
  "💠 <b>Crystals</b> are the premium currency of {bot}.\n"
  "They can only be bought with real money via @CryptoBot (USDT, TON, BTC and more).\n"
  "Crystals buy <b>collectible cards</b> — limited editions with strong in-game powers.\n\n"
  "💠 You have: <b>{gems}</b> · 🃏 cards: <b>{cards}</b>",
  "💠 <b>Բյուրեղները</b> {bot}-ի պրեմիում արժույթն են։\n"
  "Դրանք գնվում են միայն իրական գումարով @CryptoBot-ի միջոցով (USDT, TON, BTC և այլն)։\n"
  "Բյուրեղներով գնվում են <b>հավաքածուի քարտեր</b>՝ սահմանափակ տպաքանակով և ուժեղ խաղային ունակություններով։\n\n"
  "💠 Քեզ մոտ՝ <b>{gems}</b> · 🃏 քարտեր՝ <b>{cards}</b>")
_("topup_head", "💳 <b>Пополнение кристаллов</b>\nВыбери пакет. Оплата — в @CryptoBot, кристаллы придут автоматически.\n\n💠 У тебя: <b>{gems}</b>",
  "💳 <b>Top up crystals</b>\nPick a pack. You pay in @CryptoBot and the crystals arrive automatically.\n\n💠 You have: <b>{gems}</b>",
  "💳 <b>Բյուրեղների լիցքավորում</b>\nԸնտրիր փաթեթը։ Վճարումը՝ @CryptoBot-ում, բյուրեղները կգան ավտոմատ։\n\n💠 Քեզ մոտ՝ <b>{gems}</b>")
_("pack", "💠 {gems} — {amount} $", "💠 {gems} — {amount} $", "💠 {gems} — {amount} $")
_("invoice_text",
  "🧾 <b>Счёт создан</b>: 💠 {gems} за {amount} $\n\n1. Нажми «Оплатить» — откроется @CryptoBot.\n2. Оплати любой криптовалютой.\n"
  "3. Кристаллы придут сами в течение минуты. Можно нажать «Проверить».\n\n⏳ Счёт действует 1 час.",
  "🧾 <b>Invoice created</b>: 💠 {gems} for {amount} $\n\n1. Tap “Pay” — @CryptoBot will open.\n2. Pay with any crypto.\n"
  "3. Crystals arrive automatically within a minute. You can also tap “Check”.\n\n⏳ The invoice is valid for 1 hour.",
  "🧾 <b>Հաշիվը ստեղծված է</b>՝ 💠 {gems} {amount} $-ով\n\n1. Սեղմիր «Վճարել»՝ կբացվի @CryptoBot-ը։\n2. Վճարիր ցանկացած կրիպտոարժույթով։\n"
  "3. Բյուրեղները կգան ինքնաբերաբար մեկ րոպեի ընթացքում։ Կարող ես նաև սեղմել «Ստուգել»։\n\n⏳ Հաշիվը գործում է 1 ժամ։")
_("pay_off", "Оплата временно недоступна.", "Payments are temporarily unavailable.", "Վճարումը ժամանակավորապես անհասանելի է։")
_("pay_err", "Не удалось создать счёт, попробуй позже.", "Could not create an invoice, try later.", "Չհաջողվեց ստեղծել հաշիվը, փորձիր ավելի ուշ։")
_("pay_too_many", "У тебя уже есть неоплаченные счета. Оплати их или подожди час.",
  "You already have unpaid invoices. Pay them or wait an hour.", "Դու արդեն ունես չվճարված հաշիվներ։ Վճարիր դրանք կամ սպասիր մեկ ժամ։")
_("pay_wait", "Оплата ещё не поступила. Если ты оплатил — подожди минуту.",
  "The payment hasn't arrived yet. If you paid, wait a minute.", "Վճարումը դեռ չի ստացվել։ Եթե վճարել ես՝ սպասիր մեկ րոպե։")
_("pay_ok", "✅ <b>Оплата получена!</b> +{gems} 💠\nБаланс: <b>{total}</b> 💠",
  "✅ <b>Payment received!</b> +{gems} 💠\nBalance: <b>{total}</b> 💠",
  "✅ <b>Վճարումը ստացվեց։</b> +{gems} 💠\nՀաշվեկշիռ՝ <b>{total}</b> 💠")
_("pay_expired", "⌛ Счёт истёк. Создай новый.", "⌛ The invoice has expired. Create a new one.", "⌛ Հաշվի ժամկետն անցել է։ Ստեղծիր նորը։")
_("cards_head",
  "🃏 <b>Коллекционные карты</b>\nКаждая карта выпускается ограниченным тиражом, у каждой копии свой номер. "
  "Карты дают сильные способности в игре, эффекты разных карт складываются.\n\n💠 У тебя: <b>{gems}</b>",
  "🃏 <b>Collectible cards</b>\nEach card is a limited edition and every copy has its own number. "
  "Cards give strong in-game powers; effects of different cards stack.\n\n💠 You have: <b>{gems}</b>",
  "🃏 <b>Հավաքածուի քարտեր</b>\nՅուրաքանչյուր քարտ թողարկվում է սահմանափակ տպաքանակով, յուրաքանչյուր օրինակ ունի իր համարը։ "
  "Քարտերը տալիս են ուժեղ խաղային ունակություններ, տարբեր քարտերի էֆեկտները գումարվում են։\n\n💠 Քեզ մոտ՝ <b>{gems}</b>")
_("card_line", "{emoji} {name} · {price} 💠 · {left}/{supply}", "{emoji} {name} · {price} 💠 · {left}/{supply}",
  "{emoji} {name} · {price} 💠 · {left}/{supply}")
_("card_info",
  "{emoji} <b>{name}</b> · {rarity}\n{fx}\n\n💠 Цена: <b>{price}</b>\n📦 Осталось: <b>{left}</b> из {supply}{own}",
  "{emoji} <b>{name}</b> · {rarity}\n{fx}\n\n💠 Price: <b>{price}</b>\n📦 Left: <b>{left}</b> of {supply}{own}",
  "{emoji} <b>{name}</b> · {rarity}\n{fx}\n\n💠 Գինը՝ <b>{price}</b>\n📦 Մնացել է՝ <b>{left}</b> {supply}-ից{own}")
_("card_own", "\n\n✅ Твоя копия: #{serial:03d}", "\n\n✅ Your copy: #{serial:03d}", "\n\n✅ Քո օրինակը՝ #{serial:03d}")
_("card_sold_out", "Тираж распродан.", "This edition is sold out.", "Տպաքանակը սպառված է։")
_("card_owned", "Эта карта у тебя уже есть.", "You already own this card.", "Այս քարտն արդեն ունես։")
_("card_no_gems", "Не хватает {need} 💠. Пополни кристаллы.", "You need {need} more 💠. Top up crystals.",
  "Պակասում է {need} 💠։ Լիցքավորիր բյուրեղները։")
_("card_bought", "🎉 Карта твоя! «{name}» #{serial:03d}/{supply}", "🎉 The card is yours! “{name}” #{serial:03d}/{supply}",
  "🎉 Քարտը քոնն է։ «{name}» #{serial:03d}/{supply}")
_("mycards_head", "🎴 <b>Мои карты</b>", "🎴 <b>My cards</b>", "🎴 <b>Իմ քարտերը</b>")
_("mycards_none", "Пока нет ни одной карты.", "No cards yet.", "Դեռ քարտեր չկան։")
_("mycards_fx", "<b>Твои способности:</b>", "<b>Your powers:</b>", "<b>Քո ունակությունները՝</b>")
_("exchange_head", "🔁 <b>Обмен</b>\n💠 → 🪙\n\n💠 У тебя: <b>{gems}</b>", "🔁 <b>Exchange</b>\n💠 → 🪙\n\n💠 You have: <b>{gems}</b>",
  "🔁 <b>Փոխանակում</b>\n💠 → 🪙\n\n💠 Քեզ մոտ՝ <b>{gems}</b>")
_("exchange_line", "🪙 {coins} за {gems} 💠", "🪙 {coins} for {gems} 💠", "🪙 {coins}՝ {gems} 💠-ով")
_("exchange_ok", "Готово: +{coins} 🪙", "Done: +{coins} 🪙", "Պատրաստ է՝ +{coins} 🪙")
_("p_gems", "💠 Кристаллы: <b>{gems}</b> · 🃏 Карты: {cards}", "💠 Crystals: <b>{gems}</b> · 🃏 Cards: {cards}",
  "💠 Բյուրեղներ՝ <b>{gems}</b> · 🃏 Քարտեր՝ {cards}")
_("daily_gems", "💠 Карта «Корона»: ещё +{gems} 💠", "💠 “The Crown” card: +{gems} 💠 more", "💠 «Թագ» քարտը՝ ևս +{gems} 💠")
_("rw_gems", "💠 +{v} кристаллов", "💠 +{v} crystals", "💠 +{v} բյուրեղ")
_("rw_card", "🃏 карта {v}", "🃏 card {v}", "🃏 քարտ {v}")

_("r_legendary", "🟡 Легендарная", "🟡 Legendary", "🟡 Լեգենդար")
_("r_epic", "🟣 Эпическая", "🟣 Epic", "🟣 Էպիկ")
_("r_rare", "🔵 Редкая", "🔵 Rare", "🔵 Հազվագյուտ")
_("fx_pts", "📈 +{v}% к очкам рейтинга", "📈 +{v}% rating points", "📈 +{v}% վարկանիշային միավորներ")
_("fx_coins", "🪙 +{v}% монет за партии", "🪙 +{v}% coins per match", "🪙 +{v}% մետաղադրամ պարտիաներից")
_("fx_vip", "👑 VIP навсегда", "👑 VIP forever", "👑 VIP ընդմիշտ")
_("fx_armor", "🛡 Переживает первое ночное нападение в каждой партии",
  "🛡 Survives the first night attack in every match", "🛡 Վերապրում է առաջին գիշերային հարձակումը յուրաքանչյուր պարտիայում")
_("fx_vote2", "⚖️ Твой голос днём считается за два", "⚖️ Your day vote counts double", "⚖️ Քո ցերեկային ձայնը հաշվվում է կրկնակի")
_("fx_eye", "👁 В начале партии узнаёшь роль случайного игрока",
  "👁 At the start of a match you learn a random player's role", "👁 Պարտիայի սկզբում իմանում ես պատահական խաղացողի դերը")
_("fx_daily", "💠 +{v} кристаллов в бонусе дня", "💠 +{v} crystals in the daily bonus", "💠 +{v} բյուրեղ օրվա բոնուսում")

_("cn_godfather", "Крёстный отец", "Godfather", "Կնքահայր")
_("cn_phoenix", "Феникс", "Phoenix", "Փյունիկ")
_("cn_crown", "Корона", "The Crown", "Թագ")
_("cn_eye", "Всевидящее око", "All-Seeing Eye", "Ամենատես աչք")
_("cn_vest", "Бронежилет", "Bulletproof vest", "Զրահաբաճկոն")
_("cn_gavel", "Молоток судьи", "Judge's gavel", "Դատավորի մուրճ")
_("cn_ace", "Туз в рукаве", "Ace in the sleeve", "Էյս թևքում")

# ================================================================ способности карт в игре
_("armor_saved", "🛡 Твоя карта спасла тебя этой ночью — на тебя напали, но ты выжил(а)!",
  "🛡 Your card saved you tonight — you were attacked but survived!",
  "🛡 Քո քարտը փրկեց քեզ այս գիշեր՝ քեզ վրա հարձակվեցին, բայց դու ողջ մնացիր։")
_("eye_reveal", "👁 Всевидящее око: {name} — <b>{role}</b>", "👁 All-Seeing Eye: {name} is <b>{role}</b>",
  "👁 Ամենատես աչք՝ {name} — <b>{role}</b>")
_("vote_x2", " (×2)", " (×2)", " (×2)")

# ================================================================ еженедельный розыгрыш
_("btn_raffle", "🎰 Розыгрыш подарков", "🎰 Gift giveaway", "🎰 Նվերների խաղարկություն")
_("raffle_screen",
  "🎰 <b>Еженедельный розыгрыш подарков Telegram</b>\n\n"
  "🏆 За каждую победу в партии — <b>+{per_win}</b> 🎟 билет с номером. Больше побед — больше шансов!\n"
  "Раз в неделю бот случайно выбирает выигрышные билеты, результат — в нашем канале.\n\n"
  "🎁 <b>Призы:</b>\n{prizes}\n\n{when}\n\n"
  "🎟 Твои билеты: <b>{mine}</b>{nums}\n📦 В барабане: {total} билетов · 👥 {players} игроков",
  "🎰 <b>Weekly Telegram gift giveaway</b>\n\n"
  "🏆 Every match you win gives you <b>+{per_win}</b> 🎟 numbered ticket. More wins — more chances!\n"
  "Once a week the bot randomly picks the winning tickets; results go to our channel.\n\n"
  "🎁 <b>Prizes:</b>\n{prizes}\n\n{when}\n\n"
  "🎟 Your tickets: <b>{mine}</b>{nums}\n📦 In the drum: {total} tickets · 👥 {players} players",
  "🎰 <b>Telegram նվերների շաբաթական խաղարկություն</b>\n\n"
  "🏆 Պարտիայում յուրաքանչյուր հաղթանակի համար՝ <b>+{per_win}</b> 🎟 համարակալված տոմս։ Շատ հաղթանակ՝ շատ շանս։\n"
  "Շաբաթը մեկ անգամ բոտը պատահականորեն ընտրում է հաղթող տոմսերը, արդյունքը՝ մեր ալիքում։\n\n"
  "🎁 <b>Մրցանակներ՝</b>\n{prizes}\n\n{when}\n\n"
  "🎟 Քո տոմսերը՝ <b>{mine}</b>{nums}\n📦 Թմբուկում՝ {total} տոմս · 👥 {players} խաղացող")
_("raffle_when", "⏳ Розыгрыш: {day}, {time} (через {left})", "⏳ Draw: {day}, {time} (in {left})",
  "⏳ Խաղարկություն՝ {day}, {time} ({left} հետո)")
_("raffle_last", "🏁 <b>Прошлый розыгрыш:</b>", "🏁 <b>Last draw:</b>", "🏁 <b>Նախորդ խաղարկությունը՝</b>")
_("raffle_got", "🎟 +{n} билет розыгрыша: {nums}", "🎟 +{n} giveaway ticket: {nums}", "🎟 +{n} խաղարկության տոմս՝ {nums}")
_("raffle_ch_head", "🎰 <b>Еженедельный розыгрыш {bot}</b> · {date}", "🎰 <b>{bot} weekly giveaway</b> · {date}",
  "🎰 <b>{bot}-ի շաբաթական խաղարկություն</b> · {date}")
_("raffle_ch_stats", "🎟 Билетов в барабане: {total} · 👥 участников: {players}",
  "🎟 Tickets in the drum: {total} · 👥 players: {players}", "🎟 Տոմսեր թմբուկում՝ {total} · 👥 մասնակիցներ՝ {players}")
_("raffle_ch_foot",
  "🎉 Поздравляем победителей! Подарки придут в Telegram.\n🏆 Билеты даются за каждую победу в партии (+{per_win}).\n{when}",
  "🎉 Congratulations to the winners! Gifts will arrive in Telegram.\n🏆 Tickets are given for every match won (+{per_win}).\n{when}",
  "🎉 Շնորհավորում ենք հաղթողներին։ Նվերները կգան Telegram-ում։\n🏆 Տոմսերը տրվում են պարտիայում յուրաքանչյուր հաղթանակի համար (+{per_win})։\n{when}")
_("raffle_won",
  "🎉 <b>Твой билет №{num} выиграл в розыгрыше!</b>\nПриз: {prize}\nАдминистратор скоро отправит подарок тебе в Telegram 🎁",
  "🎉 <b>Your ticket #{num} won the giveaway!</b>\nPrize: {prize}\nThe admin will send the gift to your Telegram soon 🎁",
  "🎉 <b>Քո №{num} տոմսը շահեց խաղարկությունում։</b>\nՄրցանակ՝ {prize}\nԱդմինը շուտով նվերը կուղարկի քո Telegram-ին 🎁")
_("raffle_won_auto",
  "🎉 <b>Твой билет №{num} выиграл в розыгрыше!</b>\nПриз: {prize} — подарок уже в твоём профиле Telegram 🎁",
  "🎉 <b>Your ticket #{num} won the giveaway!</b>\nPrize: {prize} — the gift is already in your Telegram profile 🎁",
  "🎉 <b>Քո №{num} տոմսը շահեց խաղարկությունում։</b>\nՄրցանակ՝ {prize} — նվերն արդեն քո Telegram պրոֆիլում է 🎁")
_("rw_raffle", "🎟 +{v} билет(ов) розыгрыша", "🎟 +{v} giveaway ticket(s)", "🎟 +{v} խաղարկության տոմս")
_("wd_0", "понедельник", "Monday", "երկուշաբթի")
_("wd_1", "вторник", "Tuesday", "երեքշաբթի")
_("wd_2", "среда", "Wednesday", "չորեքշաբթի")
_("wd_3", "четверг", "Thursday", "հինգշաբթի")
_("wd_4", "пятница", "Friday", "ուրբաթ")
_("wd_5", "суббота", "Saturday", "շաբաթ")
_("wd_6", "воскресенье", "Sunday", "կիրակի")

# ================================================================ приватные столы и приглашения
_("btn_join_code", "🔑 Войти по коду", "🔑 Join by code", "🔑 Մտնել կոդով")
_("btn_invite", "📤 Пригласить друга", "📤 Invite a friend", "📤 Հրավիրել ընկերոջը")
_("btn_public", "🌍 Открытый стол", "🌍 Public table", "🌍 Բաց սեղան")
_("btn_private", "🔒 Приватный стол (по коду)", "🔒 Private table (by code)", "🔒 Փակ սեղան (կոդով)")
_("choose_privacy",
  "👑 <b>Какой стол создать?</b>\n\n🌍 <b>Открытый</b> — виден всем в лобби.\n"
  "🔒 <b>Приватный</b> — не виден в лобби, войти можно только по коду или ссылке-приглашению.",
  "👑 <b>What kind of table?</b>\n\n🌍 <b>Public</b> — visible to everyone in the lobby.\n"
  "🔒 <b>Private</b> — hidden from the lobby, join only by code or invite link.",
  "👑 <b>Ինչպիսի՞ սեղան ստեղծել</b>\n\n🌍 <b>Բաց</b>՝ երևում է բոլորին լոբբիում։\n"
  "🔒 <b>Փակ</b>՝ չի երևում լոբբիում, կարելի է մտնել միայն կոդով կամ հրավերի հղումով։")
_("private_tag", "🔒 Приватный стол", "🔒 Private table", "🔒 Փակ սեղան")
_("table_invite",
  "🔑 Код стола: <code>{code}</code>\n🔗 Приглашение: {link}",
  "🔑 Table code: <code>{code}</code>\n🔗 Invite: {link}",
  "🔑 Սեղանի կոդ՝ <code>{code}</code>\n🔗 Հրավեր՝ {link}")
_("invite_share", "🎭 Заходи ко мне за стол в {bot}! Код: {code}", "🎭 Join my table in {bot}! Code: {code}",
  "🎭 Միացիր իմ սեղանին {bot}-ում։ Կոդ՝ {code}")
_("code_ask", "🔑 Отправь код стола (например: <code>K7M2QX</code>).", "🔑 Send the table code (e.g. <code>K7M2QX</code>).",
  "🔑 Ուղարկիր սեղանի կոդը (օրինակ՝ <code>K7M2QX</code>)։")
_("code_bad", "❌ Стол с таким кодом не найден или уже закрыт.", "❌ No open table with this code.",
  "❌ Այս կոդով սեղան չի գտնվել կամ արդեն փակ է։")
_("code_started", "⏳ За этим столом игра уже идёт. Дождись следующей или создай свой стол.",
  "⏳ A game is already running at this table. Wait for the next one or create your own.",
  "⏳ Այս սեղանի շուրջ խաղը արդեն ընթանում է։ Սպասիր հաջորդին կամ ստեղծիր քո սեղանը։")
_("code_other_table", "Ты уже за другим столом (#{id}). Выйди из него, затем открой ссылку снова.",
  "You are already at another table (#{id}). Leave it, then open the link again.",
  "Դու արդեն այլ սեղանի շուրջ ես (#{id})։ Դուրս եկ, ապա նորից բացիր հղումը։")
_("joined_by_link", "✅ Ты за столом #{id}!", "✅ You joined table #{id}!", "✅ Դու #{id} սեղանի շուրջ ես։")

# ================================================================ настройки стола: открывать ли роли
_("killed_hidden", "☠️ Этой ночью убит {name}. Роль осталась тайной.", "☠️ {name} was killed tonight. The role remains a secret.",
  "☠️ Այս գիշեր սպանվեց {name}-ը։ Դերը մնաց գաղտնի։")
_("guard_died_hidden", "🛡 {name} закрыл собой жертву и погиб. Роль осталась тайной.",
  "🛡 {name} shielded the victim and died. The role remains a secret.",
  "🛡 {name}-ը իր մարմնով փակեց զոհին և զոհվեց։ Դերը մնաց գաղտնի։")
_("executed_hidden", "⚖️ Город казнил {name}. Роль осталась тайной.", "⚖️ The town executed {name}. The role remains a secret.",
  "⚖️ Քաղաքը մահապատժի ենթարկեց {name}-ին։ Դերը մնաց գաղտնի։")
_("tset_head", "⚙️ <b>Настройки стола</b>", "⚙️ <b>Table settings</b>", "⚙️ <b>Սեղանի կարգավորումներ</b>")
_("tset_night", "🌙 Роль убитого ночью: {v}", "🌙 Role of the night victim: {v}", "🌙 Գիշերը սպանվածի դերը՝ {v}")
_("tset_vote", "⚖️ Роль казнённого днём: {v}", "⚖️ Role of the executed player: {v}", "⚖️ Մահապատժի ենթարկվածի դերը՝ {v}")
_("tset_open", "👁 открывается", "👁 revealed", "👁 բացվում է")
_("tset_hidden", "🙈 скрыта", "🙈 hidden", "🙈 թաքնված")
_("tset_hint", "<i>Ведущий 👑 меняет настройки кнопками ниже до начала игры.</i>",
  "<i>The host 👑 can change settings with the buttons below before the game starts.</i>",
  "<i>Վարողը 👑 կարող է փոխել կարգավորումները ներքևի կոճակներով մինչև խաղի սկիզբը։</i>")
_("tset_only_host", "Настройки меняет только ведущий стола.", "Only the host can change settings.",
  "Կարգավորումները փոխում է միայն սեղանի վարողը։")
_("tset_roles_hidden", "🙈 Роли выбывших скрыты до конца игры.", "🙈 Roles of eliminated players stay hidden until the end.",
  "🙈 Դուրս մնացածների դերերը թաքնված են մինչև խաղի ավարտը։")

# ================================================================ голосовые
_("voice_too_long", "🎙 Голосовое слишком длинное — максимум {s} сек.", "🎙 Voice message is too long — max {s} s.",
  "🎙 Ձայնային հաղորդագրությունը շատ երկար է՝ առավելագույնը {s} վրկ։")
_("voice_slow", "🎙 Не так быстро — подожди пару секунд.", "🎙 Not so fast — wait a couple of seconds.",
  "🎙 Ոչ այդքան արագ՝ սպասիր մի քանի վայրկյան։")
_("voice_blocked", "прислал голосовое, но у тебя в настройках Telegram запрещены голосовые сообщения.",
  "sent a voice message, but voice messages are blocked in your Telegram privacy settings.",
  "ուղարկեց ձայնային հաղորդագրություն, բայց քո Telegram-ի կարգավորումներում դրանք արգելված են։")

# ================================================================ последнее слово
_("lw_prompt",
  "🕯 <b>Ты выбыл(а).</b> У тебя <b>{s} сек</b> на последнее слово — напиши сообщение или отправь голосовое. Только одно!",
  "🕯 <b>You are out.</b> You have <b>{s} s</b> for your last words — send a message or a voice note. Only one!",
  "🕯 <b>Դու դուրս ես մնացել։</b> Ունես <b>{s} վրկ</b> վերջին խոսքի համար՝ գրիր հաղորդագրություն կամ ուղարկիր ձայնային։ Միայն մեկը։")
_("lw_wait", "🕯 Последнее слово: {names}… ({s} сек)", "🕯 Last words: {names}… ({s} s)", "🕯 Վերջին խոսքը՝ {names}… ({s} վրկ)")
_("lw_head", "🕯 <b>Последнее слово {name}:</b>", "🕯 <b>Last words of {name}:</b>", "🕯 <b>{name}-ի վերջին խոսքը՝</b>")
_("lw_sent", "🕯 Твоё последнее слово услышали все.", "🕯 Everyone heard your last words.", "🕯 Քո վերջին խոսքը բոլորը լսեցին։")
_("lw_timeout", "⌛ Время на последнее слово вышло.", "⌛ Time for last words is over.", "⌛ Վերջին խոսքի ժամանակը սպառվեց։")

# ================================================================ баланс и режимы
_("tset_mode", "🎭 Режим: {v}", "🎭 Mode: {v}", "🎭 Ռեժիմ՝ {v}")
_("mode_classic", "🎯 Классика", "🎯 Classic", "🎯 Դասական")
_("mode_hardcore", "🔥 Хардкор (мафия сильнее)", "🔥 Hardcore (stronger mafia)", "🔥 Հարդքոր (մաֆիան ուժեղ է)")
_("mode_nomaniac", "🚫 Без маньяка", "🚫 No maniac", "🚫 Առանց մանիակի")
_("tset_roles", "👥 Состав сейчас: {roles}", "👥 Current roles: {roles}", "👥 Կազմը հիմա՝ {roles}")
_("in_game_roles", "👥 В игре: {roles}", "👥 In this game: {roles}", "👥 Խաղում՝ {roles}")

# ================================================================ продолжение игры за тем же столом
_("rm_ask", "🔁 <b>Играем ещё раз за этим столом?</b>\nНажми «Продолжить», если остаёшься.\n✅ Остаются: {yes}/{total} (нужно минимум {mn})\n{names}",
  "🔁 <b>Play again at this table?</b>\nTap “Continue” if you're staying.\n✅ Staying: {yes}/{total} (need at least {mn})\n{names}",
  "🔁 <b>Խաղա՞նք ևս մեկ անգամ այս սեղանի շուրջ</b>\nՍեղմիր «Շարունակել», եթե մնում ես։\n✅ Մնում են՝ {yes}/{total} (պետք է առնվազն {mn})\n{names}")
_("rm_btn", "✅ Продолжить ({n}/{total})", "✅ Continue ({n}/{total})", "✅ Շարունակել ({n}/{total})")
_("rm_yes", "✅ Ты остаёшься за столом", "✅ You're staying at the table", "✅ Դու մնում ես սեղանի շուրջ")
_("rm_no", "Ты передумал", "You changed your mind", "Դու փոխեցիր որոշումդ")
_("rm_closed", "🚪 Никто не остался — стол закрыт. /start — найти новый.",
  "🚪 Nobody stayed — the table is closed. /start to find a new one.",
  "🚪 Ոչ ոք չմնաց՝ սեղանը փակվեց։ /start՝ նորը գտնելու համար։")
_("rm_left_out", "🚪 Стол продолжает без тебя. /start — найти новый стол.",
  "🚪 The table continues without you. /start to find a new table.",
  "🚪 Սեղանը շարունակում է առանց քեզ։ /start՝ նոր սեղան գտնելու համար։")
_("rm_host_ready", "👑 <b>За столом {n} игроков — можно начинать!</b>\nНачать игру сейчас или подождать ещё игроков?",
  "👑 <b>{n} players at the table — ready to go!</b>\nStart now or wait for more players?",
  "👑 <b>Սեղանի շուրջ {n} խաղացող է՝ կարելի է սկսել։</b>\nՍկսե՞լ խաղը հիմա, թե՞ սպասել ևս խաղացողների։")
_("rm_wait", "⏳ Подождать", "⏳ Wait", "⏳ Սպասել")
_("rm_need_more", "⏳ Для игры нужно ещё {n} игрок(а). Пригласи друзей кнопкой «📤 Пригласить друга».",
  "⏳ {n} more player(s) needed. Invite friends with the “📤 Invite a friend” button.",
  "⏳ Խաղի համար պետք է ևս {n} խաղացող։ Հրավիրիր ընկերներիդ «📤 Հրավիրել ընկերոջը» կոճակով։")
_("rm_waiting_public", "⏳ Ждём игроков. Стол виден в лобби, войти можно и по коду <code>{code}</code>.\n🔗 {link}\nКогда будете готовы — «▶️ Начать игру» в сообщении стола.",
  "⏳ Waiting for players. The table is visible in the lobby; code <code>{code}</code> works too.\n🔗 {link}\nWhen ready — “▶️ Start the game” in the table message.",
  "⏳ Սպասում ենք խաղացողների։ Սեղանը երևում է լոբբիում, կարելի է մտնել նաև <code>{code}</code> կոդով։\n🔗 {link}\nԵրբ պատրաստ լինեք՝ «▶️ Սկսել խաղը» սեղանի հաղորդագրությունում։")
_("rm_waiting_private", "⏳ Ждём игроков. Стол приватный — отправь друзьям код <code>{code}</code> или ссылку:\n🔗 {link}\nКогда будете готовы — «▶️ Начать игру» в сообщении стола.",
  "⏳ Waiting for players. The table is private — send friends the code <code>{code}</code> or the link:\n🔗 {link}\nWhen ready — “▶️ Start the game” in the table message.",
  "⏳ Սպասում ենք խաղացողների։ Սեղանը փակ է՝ ուղարկիր ընկերներիդ <code>{code}</code> կոդը կամ հղումը՝\n🔗 {link}\nԵրբ պատրաստ լինեք՝ «▶️ Սկսել խաղը» սեղանի հաղորդագրությունում։")

# ================================================================ 🎄 НОВОГОДНЕЕ ОБНОВЛЕНИЕ
_("btn_xmas", "🎄 Квесты", "🎄 Quests", "🎄 Քվեստներ")
_("btn_minigames", "🎮 Мини-игры", "🎮 Mini-games", "🎮 Մինի-խաղեր")
_("btn_clans", "⚔️ Кланы", "⚔️ Clans", "⚔️ Կլաններ")
_("btn_snow_shop", "🛍 Магазин ❄️", "🛍 ❄️ Shop", "🛍 ❄️ Խանութ")
_("btn_event_top", "🏆 Топ ивента", "🏆 Event top", "🏆 Իվենթի թոփ")
_("xmas_head", "🎄 <b>Новогодний ивент Mafia QAV</b>\nВыполняй квесты, собирай снежинки ❄️ и меняй их на призы!\n🎆 Финал: {end} — топ-3 по снежинкам получат эксклюзивную карту 🌟",
  "🎄 <b>Mafia QAV New Year event</b>\nComplete quests, collect snowflakes ❄️ and trade them for prizes!\n🎆 Final: {end} — the top 3 by snowflakes get an exclusive 🌟 card",
  "🎄 <b>Mafia QAV ամանորյա իվենթ</b>\nԿատարիր քվեստներ, հավաքիր փաթիլներ ❄️ և փոխանակիր մրցանակների հետ։\n🎆 Եզրափակիչ՝ {end} — թոփ-3-ը կստանան բացառիկ 🌟 քարտ")
_("q_today", "📜 <b>Квесты на сегодня:</b>", "📜 <b>Today's quests:</b>", "📜 <b>Այսօրվա քվեստները՝</b>")
_("q_bonus", "🎁 Все три за день: +{snow} ❄️ и 🎟 билет", "🎁 All three today: +{snow} ❄️ and a 🎟 ticket", "🎁 Երեքն էլ օրվա ընթացքում՝ +{snow} ❄️ և 🎟 տոմս")
_("xmas_over", "🎆 Ивент завершён. Снежинки можно потратить в магазине.", "🎆 The event is over. You can still spend snowflakes in the shop.",
  "🎆 Իվենթն ավարտված է։ Փաթիլները կարող ես ծախսել խանութում։")
_("xmas_wallet", "❄️ Снежинки: <b>{snow}</b> · собрано всего: {total} · место: {place}",
  "❄️ Snowflakes: <b>{snow}</b> · collected: {total} · place: {place}", "❄️ Փաթիլներ՝ <b>{snow}</b> · ընդամենը՝ {total} · տեղ՝ {place}")
_("q_done", "✅ Квест выполнен: {name}\n+{snow} ❄️ +{coins} 🪙", "✅ Quest complete: {name}\n+{snow} ❄️ +{coins} 🪙", "✅ Քվեստը կատարված է՝ {name}\n+{snow} ❄️ +{coins} 🪙")
_("q_all_done", "🎉 Все квесты дня выполнены! +{snow} ❄️ и 🎟 билет розыгрыша", "🎉 All quests of the day done! +{snow} ❄️ and a 🎟 giveaway ticket",
  "🎉 Օրվա բոլոր քվեստները կատարված են։ +{snow} ❄️ և 🎟 խաղարկության տոմս")
_("q_play3", "Сыграй {n} партии", "Play {n} matches", "Խաղա {n} պարտիա")
_("q_play5", "Сыграй {n} партий", "Play {n} matches", "Խաղա {n} պարտիա")
_("q_win1", "Победи в {n} партии", "Win {n} match", "Հաղթիր {n} պարտիայում")
_("q_win3", "Победи в {n} партиях", "Win {n} matches", "Հաղթիր {n} պարտիայում")
_("q_wmafia", "Победи за мафию", "Win as the mafia", "Հաղթիր որպես մաֆիա")
_("q_wtown", "Победи за город", "Win as the town", "Հաղթիր որպես քաղաք")
_("q_kill2", "Устрани {n} игроков за мафию", "Eliminate {n} players as mafia", "Վերացրու {n} խաղացողի որպես մաֆիա")
_("q_save1", "Спаси игрока доктором", "Save a player as the doctor", "Փրկիր խաղացողին որպես բժիշկ")
_("q_find1", "Найди мафию комиссаром", "Find the mafia as the sheriff", "Գտիր մաֆիային որպես կոմիսար")
_("q_vote2", "{n} раза проголосуй против мафии", "Vote against the mafia {n} times", "{n} անգամ քվեարկիր մաֆիայի դեմ")
_("q_mg5", "Сыграй {n} мини-игр", "Play {n} mini-games", "Խաղա {n} մինի-խաղ")
_("q_mgwin", "Выиграй {n} мини-игры", "Win {n} mini-games", "Հաղթիր {n} մինի-խաղում")
_("q_daily", "Забери бонус дня", "Claim the daily bonus", "Վերցրու օրվա բոնուսը")
_("xshop_head", "🛍 <b>Магазин снежинок</b>\n❄️ У тебя: <b>{snow}</b>", "🛍 <b>Snowflake shop</b>\n❄️ You have: <b>{snow}</b>", "🛍 <b>Փաթիլների խանութ</b>\n❄️ Քեզ մոտ՝ <b>{snow}</b>")
_("xs_ticket", "🎟 {v} билет розыгрыша", "🎟 {v} giveaway ticket", "🎟 {v} խաղարկության տոմս")
_("xs_tickets5", "🎟 {v} билетов розыгрыша", "🎟 {v} giveaway tickets", "🎟 {v} խաղարկության տոմս")
_("xs_coins", "🪙 {v} монет", "🪙 {v} coins", "🪙 {v} մետաղադրամ")
_("xs_vip1", "👑 VIP на {v} день", "👑 VIP for {v} day", "👑 VIP {v} օրով")
_("xs_no", "Не хватает {need} ❄️", "You need {need} more ❄️", "Պակասում է {need} ❄️")
_("xs_ok", "✅ Куплено!", "✅ Purchased!", "✅ Գնված է։")
_("xtop_head", "🏆 <b>Топ ивента по снежинкам</b> (финал {end})\n", "🏆 <b>Event top by snowflakes</b> (final {end})\n", "🏆 <b>Իվենթի թոփ ըստ փաթիլների</b> (եզրափակիչ՝ {end})\n")
_("xtop_prizes", "🎁 1–3 место: эксклюзивная карта 🌟 «Новогодняя звезда» + VIP + 🪙 3000/2000/1000\n4–10 место: 🪙 500",
  "🎁 Places 1–3: exclusive 🌟 “New Year Star” card + VIP + 🪙 3000/2000/1000\nPlaces 4–10: 🪙 500",
  "🎁 1–3-րդ տեղ՝ բացառիկ 🌟 «Ամանորյա աստղ» քարտ + VIP + 🪙 3000/2000/1000\n4–10-րդ տեղ՝ 🪙 500")
_("xfinal_head", "🎆 <b>Итоги новогоднего ивента {bot}!</b>", "🎆 <b>{bot} New Year event results!</b>", "🎆 <b>{bot}-ի ամանորյա իվենթի արդյունքները։</b>")
_("xfinal_foot", "🎄 С Новым годом! Спасибо всем, кто играл с нами 🥂", "🎄 Happy New Year! Thanks to everyone who played with us 🥂",
  "🎄 Շնորհավոր Նոր տարի։ Շնորհակալություն բոլորին, ովքեր խաղացին մեզ հետ 🥂")
_("xfinal_won", "🎆 <b>Ты занял {place} место в новогоднем ивенте!</b>\nНаграда: 🌟 карта «Новогодняя звезда» + 👑 VIP {vip} дн. + 🪙 {coins}",
  "🎆 <b>You took place {place} in the New Year event!</b>\nReward: 🌟 “New Year Star” card + 👑 VIP {vip} days + 🪙 {coins}",
  "🎆 <b>Դու զբաղեցրիր {place}-րդ տեղը ամանորյա իվենթում։</b>\nՊարգև՝ 🌟 «Ամանորյա աստղ» քարտ + 👑 VIP {vip} օր + 🪙 {coins}")
_("xfinal_rest", "🎆 {place} место в новогоднем ивенте! Награда: 🪙 {coins}", "🎆 Place {place} in the New Year event! Reward: 🪙 {coins}",
  "🎆 {place}-րդ տեղ ամանորյա իվենթում։ Պարգև՝ 🪙 {coins}")
_("cn_snowstar", "Новогодняя звезда", "New Year Star", "Ամանորյա աստղ")

_("mg_head", "🎮 <b>Мини-игры</b>\nВыбери игру — результат решает сам Telegram 🎲\nПризы: 🪙 монеты, ❄️ снежинки, а на джекпоте 🎰 777 — ещё и 🎟 билет!\n\n🎯 Попыток сегодня: <b>{left}</b> (в день {daily}, VIP — {vip})",
  "🎮 <b>Mini-games</b>\nPick a game — Telegram itself decides the result 🎲\nPrizes: 🪙 coins, ❄️ snowflakes, and a 🎟 ticket on the 🎰 777 jackpot!\n\n🎯 Tries left today: <b>{left}</b> ({daily} a day, VIP — {vip})",
  "🎮 <b>Մինի-խաղեր</b>\nԸնտրիր խաղը՝ արդյունքը որոշում է ինքը Telegram-ը 🎲\nՄրցանակներ՝ 🪙 մետաղադրամ, ❄️ փաթիլներ, իսկ 🎰 777 ջեքփոթի դեպքում՝ նաև 🎟 տոմս։\n\n🎯 Այսօրվա փորձերը՝ <b>{left}</b> (օրական {daily}, VIP՝ {vip})")
_("mg_none", "На сегодня попытки закончились. Возвращайся завтра!", "No tries left today. Come back tomorrow!", "Այսօրվա փորձերն ավարտվեցին։ Վերադարձիր վաղը։")
_("mg_win", "🎉 Выигрыш: {prize}", "🎉 You won: {prize}", "🎉 Շահում՝ {prize}")
_("mg_lose", "😅 В этот раз мимо!", "😅 Missed this time!", "😅 Այս անգամ չստացվեց։")
_("mg_left", "Осталось попыток: {left}", "Tries left: {left}", "Մնացած փորձեր՝ {left}")
_("mg_again", "{e} Ещё раз", "{e} Again", "{e} ԵՒս մեկ անգամ")

_("clan_none", "⚔️ <b>Кланы</b>\nТы пока не в клане. Создай свой или вступи по коду!\n\n• Создание: {cost} 🪙 · до {mx} участников\n• Очки клана = очки рейтинга участников за неделю\n• Каждую неделю — клановый турнир с призами 🏆",
  "⚔️ <b>Clans</b>\nYou're not in a clan yet. Create one or join by code!\n\n• Creating: {cost} 🪙 · up to {mx} members\n• Clan score = members' rating points this week\n• Weekly clan tournament with prizes 🏆",
  "⚔️ <b>Կլաններ</b>\nԴու դեռ կլանում չես։ Ստեղծիր քոնը կամ միացիր կոդով։\n\n• Ստեղծում՝ {cost} 🪙 · մինչև {mx} անդամ\n• Կլանի միավորները = անդամների շաբաթվա վարկանիշային միավորները\n• Ամեն շաբաթ՝ կլանային մրցաշար մրցանակներով 🏆")
_("btn_clan_create", "➕ Создать клан ({cost} 🪙)", "➕ Create a clan ({cost} 🪙)", "➕ Ստեղծել կլան ({cost} 🪙)")
_("btn_clan_join", "🔑 Вступить по коду", "🔑 Join by code", "🔑 Միանալ կոդով")
_("btn_clan_top", "🏆 Топ кланов", "🏆 Clan top", "🏆 Կլանների թոփ")
_("btn_clan_kick", "❌ Исключить участника", "❌ Kick a member", "❌ Հեռացնել անդամին")
_("btn_clan_leave", "🚪 Покинуть клан", "🚪 Leave the clan", "🚪 Լքել կլանը")
_("btn_clan_leave_yes", "🚪 Да, покинуть", "🚪 Yes, leave", "🚪 Այո, լքել")
_("clan_head", "{emblem} <b>{name}</b>\n👥 {n}/{mx} · 🏆 трофеев: {trophies}\n⭐ За неделю: <b>{week}</b> (место {place}) · за всё время: {total}\n",
  "{emblem} <b>{name}</b>\n👥 {n}/{mx} · 🏆 trophies: {trophies}\n⭐ This week: <b>{week}</b> (place {place}) · all time: {total}\n",
  "{emblem} <b>{name}</b>\n👥 {n}/{mx} · 🏆 գավաթներ՝ {trophies}\n⭐ Շաբաթվա ընթացքում՝ <b>{week}</b> ({place}-րդ տեղ) · ընդամենը՝ {total}\n")
_("clan_invite", "🔑 Код клана: <code>{code}</code>\n🔗 {link}", "🔑 Clan code: <code>{code}</code>\n🔗 {link}", "🔑 Կլանի կոդ՝ <code>{code}</code>\n🔗 {link}")
_("clan_share", "⚔️ Вступай в мой клан «{name}» в Mafia QAV!", "⚔️ Join my clan “{name}” in Mafia QAV!", "⚔️ Միացիր իմ «{name}» կլանին Mafia QAV-ում։")
_("clan_top_head", "🏆 <b>Топ кланов этой недели</b>\n", "🏆 <b>This week's clan top</b>\n", "🏆 <b>Այս շաբաթվա կլանների թոփը</b>\n")
_("clan_tourney_info", "⚔️ Турнир закрывается в понедельник 00:00 (через {left}).\nПризы каждому участнику: 🥇/🥈/🥉 — 🪙 {coins}, победителям ещё 🎟 и 🏆 трофей.",
  "⚔️ The tournament closes Monday 00:00 (in {left}).\nPrize for every member: 🥇/🥈/🥉 — 🪙 {coins}; winners also get a 🎟 and a 🏆 trophy.",
  "⚔️ Մրցաշարը փակվում է երկուշաբթի 00:00-ին ({left} հետո)։\nՄրցանակ յուրաքանչյուր անդամին՝ 🥇/🥈/🥉 — 🪙 {coins}, հաղթողներին՝ նաև 🎟 և 🏆 գավաթ։")
_("clan_bad_code", "❌ Клан с таким кодом не найден.", "❌ No clan with this code.", "❌ Այս կոդով կլան չի գտնվել։")
_("clan_already", "Ты уже в клане. Сначала покинь его.", "You're already in a clan. Leave it first.", "Դու արդեն կլանում ես։ Նախ լքիր այն։")
_("clan_full", "В клане уже {mx} человек — мест нет.", "The clan already has {mx} members — it's full.", "Կլանում արդեն {mx} հոգի է՝ տեղ չկա։")
_("clan_joined", "🎉 Ты вступил в клан «{name}»!", "🎉 You joined the clan “{name}”!", "🎉 Դու միացար «{name}» կլանին։")
_("clan_new_member", "⚔️ В клан вступил {name}!", "⚔️ {name} joined the clan!", "⚔️ Կլանին միացավ {name}-ը։")
_("clan_no_coins", "Нужно {cost} 🪙, чтобы создать клан.", "You need {cost} 🪙 to create a clan.", "Կլան ստեղծելու համար պետք է {cost} 🪙։")
_("clan_ask_name", "✍️ Напиши название клана (3–20 символов).", "✍️ Send the clan name (3–20 characters).", "✍️ Գրիր կլանի անունը (3–20 նիշ)։")
_("clan_name_short", "Название слишком короткое — минимум 3 символа. Напиши ещё раз.", "The name is too short — at least 3 characters. Try again.",
  "Անունը շատ կարճ է՝ առնվազն 3 նիշ։ Գրիր նորից։")
_("clan_name_taken", "Такое название уже занято. Напиши другое.", "This name is taken. Send another one.", "Այս անունն արդեն զբաղված է։ Գրիր այլ անուն։")
_("clan_ask_emblem", "Выбери эмблему для клана <b>{name}</b> (спишется {cost} 🪙):", "Pick an emblem for the clan <b>{name}</b> ({cost} 🪙 will be charged):",
  "Ընտրիր խորհրդանիշ <b>{name}</b> կլանի համար (կգանձվի {cost} 🪙)՝")
_("clan_created", "🎉 Клан {emblem} <b>{name}</b> создан! Приглашай друзей по ссылке.", "🎉 Clan {emblem} <b>{name}</b> created! Invite friends with the link.",
  "🎉 {emblem} <b>{name}</b> կլանը ստեղծված է։ Հրավիրիր ընկերներիդ հղումով։")
_("clan_ask_code", "🔑 Отправь код клана.", "🔑 Send the clan code.", "🔑 Ուղարկիր կլանի կոդը։")
_("clan_leave_confirm", "Точно покинуть клан?", "Leave the clan for sure?", "Իսկապե՞ս լքել կլանը։")
_("clan_kick_choose", "Кого исключить из клана?", "Who should be kicked?", "Ո՞ւմ հեռացնել կլանից։")
_("clan_kicked", "Тебя исключили из клана «{name}».", "You were kicked from the clan “{name}”.", "Քեզ հեռացրին «{name}» կլանից։")
_("clan_t_head", "⚔️ <b>Итоги кланового турнира</b> · {week}", "⚔️ <b>Clan tournament results</b> · {week}", "⚔️ <b>Կլանային մրցաշարի արդյունքները</b> · {week}")
_("clan_t_foot", "🏆 Новый турнир уже начался! Создай клан или вступи в него: /clan", "🏆 A new tournament has started! Create or join a clan: /clan",
  "🏆 Նոր մրցաշարն արդեն սկսվել է։ Ստեղծիր կլան կամ միացիր՝ /clan")
_("clan_t_per", "🪙 {coins} каждому", "🪙 {coins} each", "🪙 {coins} յուրաքանչյուրին")
_("clan_t_won", "⚔️ Твой клан занял {place} место в турнире! +{coins} 🪙{extra}", "⚔️ Your clan took place {place} in the tournament! +{coins} 🪙{extra}",
  "⚔️ Քո կլանը զբաղեցրեց {place}-րդ տեղը մրցաշարում։ +{coins} 🪙{extra}")
_("month_gifts_head", "🎁 <b>Подарки Telegram за топ месяца:</b>", "🎁 <b>Telegram gifts for the monthly top:</b>", "🎁 <b>Telegram նվերներ ամսվա թոփի համար՝</b>")
_("month_gift_won", "🎁 Ты занял {place} место в топе месяца! Твой подарок: {gift} — администратор скоро отправит его тебе в Telegram.",
  "🎁 You took place {place} in the monthly top! Your gift: {gift} — the admin will send it to your Telegram soon.",
  "🎁 Դու զբաղեցրիր {place}-րդ տեղը ամսվա թոփում։ Քո նվերը՝ {gift}։ Ադմինը շուտով կուղարկի այն քո Telegram-ին։")

# ================================================================ комиссар стреляет
_("tset_sheriff", "🕵️ Комиссар: {v}", "🕵️ Sheriff: {v}", "🕵️ Կոմիսար՝ {v}")
_("tset_sh_off", "🔍 только проверяет", "🔍 checks only", "🔍 միայն ստուգում է")
_("tset_sh_on", "🔍/🔫 проверяет или стреляет (со 2-й ночи)", "🔍/🔫 checks or shoots (from night 2)", "🔍/🔫 ստուգում է կամ կրակում (2-րդ գիշերից)")
_("sh_rule_on", "🔫 Комиссар со 2-й ночи может выстрелить вместо проверки.", "🔫 From night 2 the sheriff may shoot instead of checking.",
  "🔫 2-րդ գիշերից կոմիսարը կարող է կրակել ստուգելու փոխարեն։")
_("prompt_sheriff_shoot", "🕵️ Выбери действие кнопкой сверху и цель:", "🕵️ Pick an action with the top buttons, then a target:",
  "🕵️ Ընտրիր գործողությունը վերևի կոճակներով, ապա թիրախը՝")
_("sh_mode_now", "Сейчас: {v}", "Now: {v}", "Հիմա՝ {v}")
_("sh_check", "🔍 Проверить", "🔍 Check", "🔍 Ստուգել")
_("sh_shoot", "🔫 Выстрелить", "🔫 Shoot", "🔫 Կրակել")
_("shot_made", "🔫 Выстрел в {name}. Узнаешь утром, попал ли.", "🔫 You shot at {name}. You'll know in the morning.",
  "🔫 Կրակեցիր {name}-ի վրա։ Առավոտյան կիմանաս՝ դիպա՞վ։")
