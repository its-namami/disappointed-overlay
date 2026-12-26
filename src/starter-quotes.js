// Starter quotes: language -> category path -> texts.
'use strict';

const STARTER = {
  en: {
    'family/parents/mother': [
      'Your mother would be disappointed.',
      'Your mother thinks you are working right now.',
      'Your mother tells people how hard you work.',
      'Imagine explaining this tab to your mother.',
      'Your mother would sigh and say nothing.',
      'Your mother asked how it is going. What will you say?',
      'Your mother gave up more than this for you.',
      'Your mother raised you to finish things.',
      'Your mother is not angry. You know the rest.',
      'Call your mother instead. She would like that.'
    ],
    'family/parents/father': [
      'Your father did not work this hard for this.',
      'Your father would just look at the screen, then at you.',
      'Your father would have finished by now.',
      'Your father taught you better than this.',
      'Imagine your father standing behind you.',
      'Your father would ask one question: why?',
      'Your father got up early so you could do more than this.',
      'Your father still believes you are busy.',
      'Your father would turn off the light and leave quietly.',
      'Make it something your father would nod at.'
    ],
    'family/children': [
      'Your future kids are watching.',
      'One day your kids will ask what you did with your time.',
      'You will tell your kids to put this away.',
      'Be the example you will want to give your kids.',
      'Your kids will copy what you do, not what you say.',
      'Your kids deserve a better story than this.',
      'Would you let your kids do this right now?',
      'Someday a small person will look up to you.',
      'Your kids will inherit your habits.',
      'Build something your kids can be proud of.'
    ],
    'self/future': [
      'Future you is begging you to stop.',
      'Tonight you will wish you had started now.',
      'Future you has to clean this up.',
      'You are borrowing time from tomorrow.',
      'In a year, you will not remember this tab.',
      'Future you would pay for this hour.',
      'Tomorrow is already full. Use today.',
      'Do one thing future you will thank you for.',
      'The person you want to be is not doing this.',
      'Later is going to be tired too.'
    ],
    'self/honesty': [
      'You said "just five minutes" an hour ago.',
      'Is this a break, or are you hiding?',
      'You already know what you should be doing.',
      'You are not even enjoying this.',
      'Would you write this down as work?',
      'You did not decide to come here. You drifted.',
      'Say out loud what you are doing right now.',
      'This is not research.',
      'You have seen enough for today.',
      'What are you avoiding?'
    ],
    goals: [
      'Your goals called. They miss you.',
      'This is not on your list.',
      'Someone with your goal is practising right now.',
      'Small steps count. This is not one of them.',
      'You had a plan this morning.',
      'Your goal has not moved. Have you?',
      'Ten focused minutes would beat this.',
      'You wanted this badly once. Remember?',
      'Nobody reaches a goal by scrolling.',
      'The next step is smaller than you think.'
    ],
    'mentors/teacher': [
      'Your teacher believed in you.',
      'Your teacher would write: could do better.',
      'Your teacher saw more in you than this.',
      'Your teacher stayed late for you once.',
      'Your teacher would wait until you noticed.',
      'Your teacher is still telling others about you.',
      'Your teacher would ask to see your work.',
      'Your teacher knew that look: you are not working.',
      'Your teacher gave you the tools. Use them.',
      'Your teacher would say: back to the exercise.'
    ]
  },

  de: {
    'family/parents/mother': [
      'Deine Mutter wäre enttäuscht.',
      'Deine Mutter glaubt, du arbeitest gerade.',
      'Deine Mutter erzählt allen, wie fleißig du bist.',
      'Erklär diesen Tab mal deiner Mutter.',
      'Deine Mutter würde seufzen und nichts sagen.',
      'Deine Mutter fragt, wie es läuft. Was sagst du?',
      'Deine Mutter hat für dich auf mehr verzichtet.',
      'Deine Mutter hat dir beigebracht, Dinge zu beenden.',
      'Deine Mutter ist nicht böse. Den Rest kennst du.',
      'Ruf lieber deine Mutter an. Sie würde sich freuen.'
    ],
    'family/parents/father': [
      'Dein Vater hat nicht dafür so hart gearbeitet.',
      'Dein Vater würde erst den Bildschirm ansehen, dann dich.',
      'Dein Vater wäre längst fertig.',
      'Dein Vater hat dir etwas anderes beigebracht.',
      'Stell dir vor, dein Vater steht hinter dir.',
      'Dein Vater würde nur eines fragen: Warum?',
      'Dein Vater ist früh aufgestanden, damit du mehr schaffst.',
      'Dein Vater glaubt immer noch, du hast zu tun.',
      'Dein Vater würde leise das Licht ausmachen und gehen.',
      'Mach etwas, bei dem dein Vater nicken würde.'
    ],
    'family/children': [
      'Deine zukünftigen Kinder schauen zu.',
      'Eines Tages fragen deine Kinder, was du mit deiner Zeit gemacht hast.',
      'Deinen Kindern wirst du sagen: Leg das weg.',
      'Sei das Vorbild, das du deinen Kindern sein willst.',
      'Kinder machen nach, was du tust, nicht was du sagst.',
      'Deine Kinder verdienen eine bessere Geschichte.',
      'Würdest du deinen Kindern das jetzt erlauben?',
      'Irgendwann schaut ein kleiner Mensch zu dir auf.',
      'Deine Kinder erben deine Gewohnheiten.',
      'Bau etwas, worauf deine Kinder stolz sein können.'
    ],
    'self/future': [
      'Dein zukünftiges Ich bittet dich aufzuhören.',
      'Heute Abend wünschst du dir, du hättest jetzt angefangen.',
      'Dein zukünftiges Ich muss das ausbaden.',
      'Du leihst dir gerade Zeit von morgen.',
      'In einem Jahr weißt du von diesem Tab nichts mehr.',
      'Dein zukünftiges Ich würde für diese Stunde bezahlen.',
      'Morgen ist schon voll. Nutze heute.',
      'Tu eine Sache, für die du dir später dankst.',
      'Der Mensch, der du sein willst, macht das hier nicht.',
      'Später bist du auch müde.'
    ],
    'self/honesty': [
      '„Nur fünf Minuten“ war vor einer Stunde.',
      'Ist das eine Pause oder versteckst du dich?',
      'Du weißt längst, was du tun solltest.',
      'Du hast nicht einmal Spaß daran.',
      'Würdest du das als Arbeitszeit aufschreiben?',
      'Du hast dich nicht dafür entschieden. Du bist abgedriftet.',
      'Sag laut, was du gerade machst.',
      'Das ist keine Recherche.',
      'Für heute hast du genug gesehen.',
      'Wovor drückst du dich?'
    ],
    goals: [
      'Deine Ziele haben angerufen. Sie vermissen dich.',
      'Das steht nicht auf deiner Liste.',
      'Jemand mit deinem Ziel übt gerade.',
      'Kleine Schritte zählen. Das hier ist keiner.',
      'Heute Morgen hattest du einen Plan.',
      'Dein Ziel hat sich nicht bewegt. Und du?',
      'Zehn konzentrierte Minuten wären mehr wert.',
      'Du wolltest das mal unbedingt. Weißt du noch?',
      'Niemand erreicht sein Ziel durch Scrollen.',
      'Der nächste Schritt ist kleiner, als du denkst.'
    ],
    'mentors/teacher': [
      'Dein Lehrer hat an dich geglaubt.',
      'Dein Lehrer würde schreiben: Da geht mehr.',
      'Dein Lehrer hat mehr in dir gesehen als das.',
      'Dein Lehrer ist mal länger für dich geblieben.',
      'Dein Lehrer würde warten, bis du es selbst merkst.',
      'Dein Lehrer erzählt heute noch von dir.',
      'Dein Lehrer würde jetzt gern deine Arbeit sehen.',
      'Dein Lehrer kannte diesen Blick: Du arbeitest nicht.',
      'Dein Lehrer hat dir das Werkzeug gegeben. Nutze es.',
      'Dein Lehrer würde sagen: Zurück zur Aufgabe.'
    ]
  },

  ja: {
    'family/parents/mother': [
      'お母さんががっかりするよ。',
      'お母さんは、君が今頑張っていると思っている。',
      'お母さんは君の努力をみんなに自慢している。',
      'この画面、お母さんに説明できる？',
      'お母さんなら、黙ってため息をつくだろう。',
      'お母さんに「調子はどう？」と聞かれたら？',
      'お母さんは君のために、もっと多くを我慢した。',
      '最後までやりなさいと、お母さんに教わったはず。',
      'お母さんは怒っていない。ただ、ね。',
      'それより、お母さんに電話しよう。'
    ],
    'family/parents/father': [
      'お父さんはこのために頑張ったんじゃない。',
      'お父さんなら、画面を見て、それから君を見る。',
      'お父さんなら、もう終わらせている。',
      'お父さんはこんなことを教えていない。',
      '後ろにお父さんが立っていたら？',
      'お父さんなら一言、「なぜ？」と聞くだろう。',
      'お父さんは君のために朝早く起きていた。',
      'お父さんは、君が忙しいとまだ信じている。',
      'お父さんなら、静かに電気を消して出ていく。',
      'お父さんがうなずくことをしよう。'
    ],
    'family/children': [
      '未来の子どもたちが見ている。',
      'いつか子どもに「何をしていたの？」と聞かれる。',
      '子どもには「もうやめなさい」と言うはずだ。',
      '子どもに見せたい背中になろう。',
      '子どもは言葉ではなく、行動をまねする。',
      '子どもには、もっといい話を聞かせたい。',
      '自分の子どもなら、今これを許す？',
      'いつか小さな誰かが君を見上げる。',
      '習慣は子どもに受け継がれる。',
      '子どもが誇れるものを作ろう。'
    ],
    'self/future': [
      '未来の自分が「やめて」と言っている。',
      '今夜、「あの時始めていれば」と思うよ。',
      '後始末をするのは未来の自分だ。',
      '明日から時間を借りている。',
      '一年後、このページのことは覚えていない。',
      '未来の自分は、この一時間を買い戻したい。',
      '明日はもういっぱい。今日を使おう。',
      '未来の自分に感謝されることを、一つだけ。',
      'なりたい自分は、これをしていない。',
      '「あとで」の自分も疲れている。'
    ],
    'self/honesty': [
      '「あと五分だけ」は一時間前だった。',
      'これは休憩？それとも逃げている？',
      '何をすべきか、もう分かっているはず。',
      '実は、そんなに楽しくないよね。',
      'これを仕事の時間として書ける？',
      '選んで来たんじゃない。流されて来たんだ。',
      '今していることを、声に出して言ってみて。',
      'これは調べものじゃない。',
      '今日はもう十分見た。',
      '何から逃げているの？'
    ],
    goals: [
      '目標が君を待っている。',
      'これは今日のリストにない。',
      '同じ目標の誰かが、今練習している。',
      '小さな一歩は大事。でも、これは違う。',
      '今朝は計画があったはず。',
      '目標は動いていない。君は？',
      '集中した十分のほうが、ずっといい。',
      'あんなに叶えたかったこと、覚えている？',
      'スクロールで目標に届いた人はいない。',
      '次の一歩は、思ったより小さい。'
    ],
    'mentors/teacher': [
      '先生は君を信じていた。',
      '先生なら「もっとできる」と書くだろう。',
      '先生は君の中に、もっと大きなものを見ていた。',
      '先生は君のために遅くまで残ってくれた。',
      '先生なら、君が気づくまで待つだろう。',
      '先生は今でも君の話をしている。',
      '先生に「見せてごらん」と言われたら？',
      '先生はその顔を知っている。さぼっている顔だ。',
      '道具は先生がくれた。あとは使うだけ。',
      '先生なら言う。「さあ、続きをやろう」'
    ]
  }
};

const STARTER_QUOTES = Object.entries(STARTER).flatMap(([language, categories]) =>
  Object.entries(categories).flatMap(([category, texts]) =>
    texts.map((text) => ({ text, language, categories: [category] }))));

module.exports = { STARTER_QUOTES };
