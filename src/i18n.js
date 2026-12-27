// 画面の文言（日本語 / 英語）
export const TEXT = {
  title: ['2D 群衆アニメーション ラボ', '2D Crowd Animation Lab'],
  subtitle: ['同じ絵を並べただけの群れを、1 行で「生きた群衆」に変える', 'Turn copy-pasted sprites into a living crowd with one line'],
  readme: ['技術解説 (README)', 'How it works (README)'],
  lang: ['English', '日本語'],
  sceneHead: ['場面', 'Scene'], startHead: ['ループの開始位置', 'Loop start'], viewHead: ['操作・表示', 'Actions & view'], numHead: ['数値', 'Numbers'], pitHead: ['落とし穴を試す（切ると壊れる）', 'Break it on purpose (turn off to see the bug)'], walkHead: ['動き', 'Motion'],
  farm: ['夕暮れの農場', 'Sunset farm'], live: ['夜のライブ', 'Night concert'], reef: ['海底神殿', 'Sunken temple'],
  compare: ['比較', 'Compare'], same: ['全員同じコマ', 'Same frame'], random: ['ランダム開始', 'Random start'], wave: ['ウェーブ', 'Wave'],
  compareS: ['左: 同じ / 右: ランダム', 'Left: same / right: random'], sameS: ['よくある失敗', 'The usual mistake'], randomS: ['1 行で解決', 'The one-line fix'], waveS: ['x 座標で位相を決める', 'Phase from x position'],
  startle: ['全員驚かす', 'Startle all'], debug: ['コマ番号', 'Frame numbers'], pause: ['一時停止', 'Pause'], speed: ['速度', 'Speed'], seed: ['シード', 'Seed'],
  spread: ['再生速度のばらつき', 'Speed spread'], wavePx: ['波長', 'Wavelength'], off: ['オフ', 'off'],
  randomProgress: ['コマの途中も乱数にする', 'Randomize progress inside the frame'], reroll: ['ループに戻るたび振り直す', 'Re-roll on every loop start'], skipSame: ['同じループなら再生し直さない', 'Skip if already in that loop'],
  idle: ['待機', 'Idle'], walk: ['歩行（等速）', 'Walk (fixed speed)'], slip: ['歩行（コマだけ変速: 足が滑る）', 'Walk (anim speed only: feet slide)'], scaled: ['歩行（移動も同じ倍率）', 'Walk (movement scaled too)'],
  sync: ['同期度 R', 'Sync R'],
  mRing: ['位相リング', 'Phase ring'], mScatter: ['x 座標 → 位相', 'x position → phase'], mHist: ['今どのコマにいるか', 'Which frame now'], mSwitch: ['1 tick に絵が変わった数', 'Frame changes per tick'], mSync: ['同期度 R の推移', 'Sync R over time'],
  sec: ['秒', 's'],
  keys: ['クリック: 近くの個体を驚かす ・ Space: 全員驚かす ・ 1〜4: 開始位置 ・ Q/W/E: 場面 ・ D: コマ番号 ・ S: 速度 ・ P: 一時停止', 'Click: startle nearby ・ Space: startle all ・ 1-4: loop start ・ Q/W/E: scene ・ D: frame numbers ・ S: speed ・ P: pause'],
};
export const INFO = {
  compare: [
    ['左は全員がコマ 0 から、右は 1 体ごとに違う位置から始まります。絵も速さもコマ数もまったく同じで、違うのは「開始位置」だけです。', ['左の同期度 R は常に 1.00', '右の R は低いまま（17 羽だと 0.2 前後）', '「全員驚かす」で一斉に戻っても、右はまたばらける']],
    ['Everyone on the left starts at frame 0; everyone on the right starts somewhere different. Same art, same speed, same frames. Only the start position differs.', ['Left: sync R stays at 1.00', 'Right: R stays low (about 0.2 for 17 hens)', 'Startle everyone: the right side scatters again on return']],
  ],
  same: [
    ['play() は必ず先頭のコマから始まるので、同時に出した個体は永遠に揃ったままです。群れではなく 1 台の機械に見えます。', ['play(anim)', 'R = 1.00', '全員の絵が同じ tick で切り替わる']],
    ['play() always starts at the first frame, so sprites spawned together stay in lockstep forever. It reads as one machine, not a crowd.', ['play(anim)', 'R = 1.00', 'Every sprite changes its picture on the same tick']],
  ],
  random: [
    ['ループを始めるたびに、コマ番号とコマの途中の進み具合の両方を乱数で決めます。個体どうしのずれは時間が経っても変わりません。', ['play(anim) の「後」に位置を設定', 'frame = 0〜19 の整数、progress = 0〜1', 'ワンショット（驚く）は必ずコマ 0 から等速']],
    ['Each time a loop starts, pick both the frame and the progress inside that frame at random. The offsets between sprites then stay constant forever.', ['Set the position after play(anim)', 'frame = integer 0-19, progress = 0-1', 'One-shots (startle) always start at frame 0, normal speed']],
  ],
  wave: [
    ['開始位置を乱数ではなく x 座標から計算します。全員が 1 つの時計を共有するので、後から現れた個体も波にぴったり乗ります。', ['loops = 時計 × fps ÷ コマ数', '位相 = (loops − x ÷ 波長) を 0〜1 に折り返す', '1 ループごとに波が 1 波長ぶん右へ進む', '速度のばらつきは無効（波が崩れるため）']],
    ['The start position comes from x instead of a random number. Everyone shares one clock, so late arrivals still land exactly on the wave.', ['loops = clock × fps ÷ frames', 'phase = (loops − x ÷ wavelength) wrapped to 0-1', 'The wave moves one wavelength right per loop', 'Speed spread is ignored (it would break the wave)']],
  ],
};
