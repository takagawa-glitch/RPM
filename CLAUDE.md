# RPM（回転数で進める学習ノルマ）— 開発メモ

複数の人が使う学習用Webアプリ。顧問先データは扱わない。共通ルールの「Python/tkinter」ではなく、ユーザーの指示で Web（GitHub Pages）として作り、将来 iPhone アプリにする（`docs/iPhoneアプリ化.md`）。
claude.ai のログインは使わない（ユーザーの指示）。

- GitHub: https://github.com/takagawa-glitch/RPM.git（main ブランチ。リポジトリのルート＝このフォルダ）
- 公開: GitHub Pages（main / root）https://takagawa-glitch.github.io/RPM/
- Firebase: プロジェクト `rpm-c7e54`（Authentication はメール/パスワードのみ、Firestore は asia-northeast1、ルールは firestore.rules）。2026-10-27 に端末間の同期を確認済み。

## 構成
```
学習WEBアプリ/
├─ index.html            入口
├─ manifest.webmanifest  ホーム画面に追加したときの名前・アイコン
├─ css/style.css         見た目（色は :root の変数だけを使う。ダークモード対応）
├─ js/plan.js            計算（画面・保存に触れない。テスト対象）
├─ js/store.js           保存（端末の localStorage／Firebase）
├─ js/firebase-config.js Firebase の接続先（空なら同期なし）
├─ js/app.js             画面と操作
├─ js/garage.js          ガレージの絵（乗り物9種類の SVG・タコメーター）
├─ firestore.rules       Firestore のルール（本人だけ読み書き）
├─ icons/                アイコン（tools/make_icons.py で作る）
├─ tests/plan.test.js    計算のテスト（node:test）
├─ tools/make_icons.py
├─ docs/iPhoneアプリ化.md
├─ リリースノート/        職員に影響する変更の記録（YYYY-MM-DD.md）
├─ 計画ファイル/          講座ごとの計画ファイル（読み込み用 JSON。Git 対象外）
└─ 旧版/                 claude.ai 版（Git 対象外・参照のみ）
```
ライブラリ: なし。Firebase SDK 10.12.2 は gstatic から、同期を使うときだけ読み込む。フォントは Google Fonts。

## データ
目標1件 = `{ id, name, examDate(YYYY-MM-DD), dayWeights[日..土]|null, reviewHist[], scoreTarget|null, hoursTarget|null, phases[], events[], scores[], createdAt, updatedAt }`。
- `phases` = `{ name, from, to }`（全体スケジュールの時期の帯。app.js の `timeline`）。全体スケジュールの予定の行は、名前の最初の言葉（例: 山川答練）が3件以上なら1行、それ以外は「講座・模試など」（`eventRows`）。
- `events` = `{ id, date, title, done }`。`scores` = `{ id, date, title, kind('taku'|'sen'|'ans'), score, max, subjects{科目名: 点} }`。科目と足切りの目安は app.js の `KINDS`（択一 各10点・4点未満、選択 各5点・3点未満）。
- `reviewHist` = `[{ from, days[0=日..6=土] }]`（復習の曜日の履歴）。設定した日より前の計算を変えないため、履歴で持つ（`reviewDaysAt`・`setReviewDays`）。
- `dayWeights`・`reviewHist` は目標の教材の計算に渡す（app.js の `resolve`）。
教材1件 = 1オブジェクト（`goalId` と `followGoal` を持つ。followGoal が true なら、計算の前に target を目標の examDate に置き換える＝app.js の `resolve`）:
`{ id, goalId, followGoal, name, unit('p'|'q'|'k'＝回), total, start, target(YYYY-MM-DD), reps, speed, sections|null, createdAt, updatedAt, log, reviews, times, timer }`
- `times` = `[{ id, date, min, sec（区切りの名前）|null, src('timer'|'manual') }]`（勉強時間）。`timer` = `{ startedAt（ミリ秒）, sec }|null`（計っている途中。Firestore に保存するので端末をまたいで止められる。同時に1つ）。止めたら計り始めた日の記録にする（`stopTimer`）。集計は plan.js の `series`（日・週〔月曜はじまり〕・月）・`breakdown`・`subjectKey`（労基1→労基、雇保→雇用）。時間はノルマの達成・ガレージに関係させない。
- 教材を決めない時間（ユーザーの指示 2026-12-02）: 目標の `times`・`timer` に同じ形（`memo` 付き）で持つ。`timeEntries(mats, goals)` で「教材なし」（`NO_MAT`）として集計に入る。タイマーは教材・目標のどちらか1つだけ（app.js の `running`・`stopRunning`）。目標はいつも選ぶ（前回選んだ目標を localStorage `rpm-free-goal` に持つ）。
- `reviews` = `{ 'YYYY-MM-DD': { r 周, from, to } }`（復習の記録。番号は周の中の通し。周回の進みには入れない）。
- `sections` = `[{ name, from, to, start }]`（科目ごとの区切り。from の順・開始日も同じ順か後）。
- `log` = `{ 'YYYY-MM-DD': [周目, ページ] }`。その日の終わりにどこまで進んだか。
- 2026-10-29 に「毎日復習（忘却曲線）」から「周回型」に変更。前の形の `batches`（と `intervals`）は `P.migrate` で1周目の進みとして読み替え、次に保存したときに新しい形になる。
- 保存先: ログインなし → localStorage `rpm-v2-materials`・`rpm-v2-goals`。ログイン → Firestore `users/<uid>/materials/<id>`・`users/<uid>/goals/<id>`（オフライン用の控えあり）。
- 目標を削除しても教材は消さず「目標なし」へ移す（試験日に合わせていた教材は、試験日を自分の目標日として残す）。
- バックアップ: `{ app:'RPM', version:4, exportedAt, goals[], materials[] }` の JSON（前の版も読める。前の形の教材は読み込んだあと読み替える）。
- 計画ファイル: `{ app:'RPM', kind:'plan', goal:{ name, examDate, dayWeights, scoreTarget, events[{date,title}] }, materials[] }`。読み込むときに入れる目標を選ぶ（app.js の `applyImport`）。教材は `log` を持てる。`replaceNames` に書いた名前の教材は、チェックがあれば削除して置き換える。`removeEventTitles` に書いた名前の予定は、済みでなければ削除する（日付を変えた予定の置き換え用）。入れる目標に同じ名前の教材があれば入れない。`計画ファイル/山川2027_計画.json` は時期4つ（基礎・2周目と弱点つぶし・実戦・直前）も持つ。予定は公式の配信スケジュール（yamakawa-sr.net/schedule/）の講座も入れた: 過去問10年網羅のダウンロード（目安の日）、ひっかけ300選（その科目の山川答練の翌週の日曜）、だき合せ（配信日の翌週の日曜）、Monthly、直前講座の WEB 配信日（ユーザーは WEB で見る）、模試の解説。読み込み先の目標に時期がなければ入れる。山川の受講モデルスケジュール（11/7開始）と、ユーザーから聞いた OUTPUT の問題数で作った。OUTPUT は労基法アウトプット1・2（109+110問）を先頭の区切りにまとめ、その記録を通しの位置に読み替えて `log` に入れた（計1631問）。
- 区切りのある教材の画面表示と記録の入力は、区切りの中の番号（app.js の `local`・`lpos`）。保存は通しの番号。
- ガレージ: 最後に見た乗り物の段階を localStorage `rpm-garage-stage` に持ち、段階が変わったら「進化しました」（または「戻りました」）を閉じるまで出す。
- 画面の明るさ: localStorage `rpm-theme`（light〔標準〕/ dark / auto）。index.html の先頭で data-theme を付ける。
- 色の根拠は css/style.css の先頭のコメント。赤は削除・エラーと「連続達成 -○日」（ユーザーの指示）だけに使い、遅れはオレンジ（--late）。

## 計算（plan.js・周回型）
- 1周目を p.1 から最後まで終えてから2周目を p.1 から……と `reps` 周回る。1周目の途中で復習は出さない（ユーザーの指示）。
- n周目の1ページの負担 = speed^(n-1)（下限0.1。speed は 0.5〔標準〕/0.7/1）。後の周ほど短い日数で回る。
- 今日のノルマ = 昨日までに残った負担 ÷ 今日を含む目標日までの残り日数 を、ページ数に戻したもの（`quota`）。毎日組み直す（リスケ）。目標日を過ぎたら残り全部。
- `roundPlan`: 周ごとの終わった日／いまのペースでの終わる予定日。`pace`: 最初の計画（負担を毎日均等）との差。
- 区切り: 1周目は `availableAt`（開始日が来た区切りの最後）まで。開いている分は次の区切りが始まる前日までに終える量と、全体を均等に割った量の多いほう。開いている分を終えたら `waiting`（ノルマ0）。
- 曜日ごとの量: 残りの負担 × 今日の比率 ÷ 目標日までの比率の合計（`weightSum`）。比率0の日は `rest`（ノルマ0）。
- 復習の曜日（ユーザーの指示 2026-12-01: 平日と日曜は新しい分、土曜は復習）: `quota` は `review: true`・ノルマ0（区切り待ちより優先）。`reviewQuota` がいまの周の範囲を前回の続きから出し、最後まで行くと先頭へ（周が変わった直後は前の周の全部）。量 = その曜日の比率で進めたときの負担 ÷（周の負担 × `REVIEW_COST` 0.5）。`dayStatus` は復習の量で判定する。目標日のあとは復習の日にしない。
- `dayStatus`: ノルマ0の日（開始前・休み・区切り待ち）は 'none'（連続達成を途切れさせない）。その日のノルマを達成したら 'full'。`streak` は全教材が 'full' の日の連続数（今日が途中なら昨日から）。`missStreak` は昨日までノルマに届かなかった日（記録なし・一部）の連続数で、画面では「連続達成 -○日」と赤で出す（今日達成したら 0）。

- ガレージ（`journey`）: 全教材のノルマを達成した日（`allMet` が true）ごとに 10km ＋ 連続ボーナス（連続2日目から +1km/日、最大 +20km）。達成できない日（false）が3日続くと1日15km減る（最高距離の半分が下限）。やる分のない日（null）は数えない。今日は達成したときだけ数える。距離で `STAGES`（9段階）が決まる。回転数（garage.js の `rpmOf`）は 1000＋連続日数×250（最大11000・レッドゾーン9000から。ユーザーの指示）、できない日は800。毎回、記録から計算し直す（保存しない）。

## 処理記録・起動エラー
共通ルールの処理記録・error.log は、顧問先データを扱う Windows の業務ツール向けのため対象外。エラーは画面のメッセージで知らせる。

## テスト
```
npm test
```
画面の確認は、架空の教材（「サンプル教材で試す」）で行う。ローカルでは `py -m http.server 8000`。

## 更新するとき（キャッシュ対策）
GitHub Pages はファイルを10分間ブラウザに保存させる。更新したら、`index.html`・`js/app.js`・`js/store.js` の `?v=` の値（例: 20261027b）を全部同じ新しい値に変えてからプッシュする。
この値がそのまま画面の「版」になる（20261104d → 2026.11.04d。画面の下と設定に表示）。アプリは開いたとき・画面に戻ったときに公開中の index.html の値を調べ、違えば「新しい版があります」と出す。

## Git
- `.gitignore` で 旧版/、バックアップ JSON、ログ、`.env` などを除外。
- `firebase-config.js` は公開前提の識別子なのでコミットしてよい。サービスアカウントの鍵（`*-service-account*.json`）は絶対にコミットしない。
- このフォルダは Box で同期されている。`.git` の同期中に Git 操作が失敗したら、Box の同期が終わってからやり直す。

## できないこと（Web の制約）
- ページを閉じている間の通知、他のアプリの使用制限。→ iPhone アプリ化で対応（docs/iPhoneアプリ化.md）。
