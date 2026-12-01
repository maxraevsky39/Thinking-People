# Staging и production TP

Одна ветка GitHub main. Plasmic синхронизирует код в неё. Публикация кода отделена от публикации сайта.

## Команды от bsadmin

- `tp-site` или `tp-site stage`: получить origin/main, собрать конкретный коммит и обновить только staging. Незакоммиченные файлы рабочей папки не участвуют. Рабочая папка не сбрасывается и не сливается автоматически.
- `tp-site status`: ID, SHA, Build ID и состояние двух окружений.
- `tp-site promote <release-id>`: опубликовать точный проверенный релиз без Git pull и новой сборки.
- `tp-site rollback`: вернуть предыдущий production-релиз.
- `tp-site stage --local` (также старый `tp-site --local`): проверить локальные изменения. Такие релизы нельзя продвигать в production; сначала commit/push и обычный stage.

Пример: sudo -iu bsadmin tp-site stage

Сборку из автоматизации запускать независимо от SSH через systemd, например от root:
`systemd-run --unit=tp-stage --collect /usr/sbin/runuser -l bsadmin -c '/home/bsadmin/bin/tp-site stage'`
Лог: `journalctl -u tp-stage -f`. Публикация запускается только явно с выбранным ID.

## Как устроено

- Staging: staging-tp.brainfitness.info, tp-site-staging, 127.0.0.1:3001.
- Production: thinking-people.eu, tp-site, 127.0.0.1:3000.
- Оба процесса NODE_ENV=production.
- Неизменяемые артефакты: /home/bsadmin/releases/tp-site-artifacts/<id>/runtime.tar.gz, контрольная сумма и release.json.
- Рабочие копии: /home/bsadmin/releases/tp-site-staging и tp-site-production. Общую папку запуска между окружениями не использовать: Next.js изменяет ISR-кэш.
- Env: /home/bsadmin/shared/tp-site/app.env и /home/bsadmin/shared/tp-site-staging/app.env.
- Env сборки: /home/bsadmin/shared/tp-site/build.env. SITE_URL=https://thinking-people.eu. Секреты сборки не входят в архив запуска.
- Кэши изображений постоянные внутри каждого окружения; ISR, журналы и лимиты заявок изолированы. Секрет revalidate отдельный для staging.
- Сохраняются минимум три последних релиза окружения, текущий и предыдущий защищены от очистки. Старые legacy-релизы автоматически не удаляются. Хешированные JS/CSS сохраняются для открытых вкладок и Plasmic Host.

Staging не индексируется и не загружает GTM, даже после согласия. Production загружает GTM только после согласия и разрешающего ответа /api/runtime-config/. Этот API не возвращает секреты и не кэшируется.

## Общая Strapi и формы

Strapi общая. Опубликованный контент может обновляться через revalidate и клиентские запросы независимо от релиза кода. Продвижение не является снимком базы данных. Запросы Plasmic не изменяются.

Оба окружения отправляют заявки в рабочий webhook по решению владельца. Тестовая отправка создаёт реальную заявку. Журналы и лимиты разные.

Production revalidate сохраняет существующий секрет. После переключения event маршрут /api/revalidate/ остаётся совместимым. Staging принимает запросы только со своим секретом. Не публиковать эти секреты в Git или клиентском коде.

## Домены

После миграции www и обычные страницы event перенаправляются 301 на thinking-people.eu с сохранением пути и query. event/plasmic-host/ остаётся на staging; /_next/static/ обслуживает хешированные ресурсы обоих окружений. Миграцию event включать только после проверки DNS основного домена.

DNS: A @ и A www → 82.26.91.140, TTL 300. Не оставлять конфликтующие A/AAAA/CNAME; MX и почтовые TXT не менять.

Сертификат основного домена уже выпущен через DNS-01. После переключения DNS: перевести продление на webroot /var/www/letsencrypt, выполнить certbot renew --cert-name thinking-people.eu --dry-run, включить reload nginx после продления. До этого ручной DNS-hook не обеспечивает автоматическое создание TXT.

## Проверка перед promote

Открыть staging, проверить EN/LV, страницу направления, кейс, блог, формы и настройки cookie. Проверить Plasmic Host. Записать ID из stage/status; публиковать именно его, даже если main уже обновилась.

Команда сама проверяет статические HTML, контрольную сумму артефакта и HTTP-ответы /en/, /lv/, /api/runtime-config/. При неуспешном запуске возвращается предыдущая версия. Ручной rollback не меняет базу Strapi и DNS.

После сохранения DNS выполнить от root `/home/bsadmin/tp_site/deploy/activate-primary-domain`. Команда проверяет A/AAAA через два резолвера, доступность production, включает редирект event и выполняет тестовую перенастройку Certbot на HTTP-01. До готовности DNS прекращает работу без переключения.
