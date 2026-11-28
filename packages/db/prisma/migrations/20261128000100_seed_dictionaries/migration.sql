-- Seed reference dictionaries, taken from the 'dictionary' sheet of Траты_Доходы.xlsx.

-- Transactions, projects and counterparties are personal data and are loaded locally via `npm run db:import`.

INSERT INTO "categories" ("name") VALUES
  ('кафе'),
  ('еда домой'),
  ('еда работа'),
  ('игрушки Костя'),
  ('авто'),
  ('быт'),
  ('доставка еды'),
  ('вело'),
  ('красота и здоровье'),
  ('такси'),
  ('пилюльки'),
  ('связь'),
  ('жильё'),
  ('маме'),
  ('доктора'),
  ('мото'),
  ('коммуналка'),
  ('топливо'),
  ('образование'),
  ('дороги'),
  ('соц обязательства'),
  ('выходы'),
  ('кредиты'),
  ('одежда Костя'),
  ('налоги'),
  ('цифровые сервисы'),
  ('инвестиции'),
  ('путешествия'),
  ('дети')
ON CONFLICT ("name") DO NOTHING;

INSERT INTO "tags" ("name") VALUES
  ('гараж'),
  ('еда'),
  ('авто'),
  ('aveo'),
  ('вело'),
  ('спорт'),
  ('запчасти'),
  ('инструмент'),
  ('дорога'),
  ('быт'),
  ('аптека'),
  ('связь'),
  ('коммуналка'),
  ('красота'),
  ('вкусняхи'),
  ('фитнес.еда'),
  ('аренда жилья'),
  ('соц обязательства'),
  ('мото'),
  ('книги'),
  ('ипотека'),
  ('дом'),
  ('мама'),
  ('кино'),
  ('концерт')
ON CONFLICT ("name") DO NOTHING;

INSERT INTO "banks" ("name") VALUES
  ('TBank'),
  ('yandex'),
  ('Ozon'),
  ('Наличка'),
  ('МТС'),
  ('OTP Bank'),
  ('AlfaBank'),
  ('Raiffeisen'),
  ('сбербанк'),
  ('ВТБ'),
  ('zenith'),
  ('wildberries'),
  ('уралсиб'),
  ('octobank'),
  ('kapital')
ON CONFLICT ("name") DO NOTHING;

INSERT INTO "income_sources" ("name") VALUES
  ('Эксперт система'),
  ('tbank'),
  ('Инвестиции'),
  ('freed'),
  ('olx'),
  ('devexperts'),
  ('yandex'),
  ('государство'),
  ('альфа'),
  ('втб'),
  ('мтс'),
  ('продажа имущества'),
  ('ОТП'),
  ('уралсиб')
ON CONFLICT ("name") DO NOTHING;
