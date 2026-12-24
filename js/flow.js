'use strict';

/*
 * Fluxo conversacional em estilo WhatsApp — baseado integralmente
 * nos activos e perguntas do Desafio de Pilates na Parede (21 dias).
 */
window.CHAT_FLOW = [
  {
    id: 'welcome',
    type: 'single',
    messages: [
      {
        kind: 'image',
        src: 'assets/pilates-wall-preview.jpg',
        badge: 'Pilates na Parede · 21 Dias',
        caption: 'Olá! Seja muito bem-vinda! 👋\n\nSabias que *10 minutos por dia na parede*, sem sair de casa, já chegam para começares a secar a barriga e sentires o corpo mais firme em *21 dias*?'
      },
      {
        kind: 'text',
        text: 'Vou fazer-te algumas perguntas rápidas aqui mesmo para montar o *teu plano personalizado* — leva menos de 2 minutos. Qual é a tua *faixa etária*?'
      }
    ],
    options: [
      { label: '18 a 29 anos', emoji: '🌸' },
      { label: '30 a 39 anos', emoji: '✨' },
      { label: '40 a 49 anos', emoji: '💫' },
      { label: '50 ou mais', emoji: '🌺' }
    ]
  },
  {
    id: 'zones',
    type: 'multi',
    messages: [
      { kind: 'text', text: 'Óptimo! Que parte do teu corpo gostarias de trabalhar primeiro?\n_Podes seleccionar uma ou mais opções._' }
    ],
    options: [
      { label: 'Pneuzinhos', emoji: '🎯' },
      { label: 'Cintura', emoji: '⏳' },
      { label: 'Barriga', emoji: '🔥' },
      { label: 'Glúteos', emoji: '🍑' },
      { label: 'Pernas', emoji: '🦵' },
      { label: 'Braços', emoji: '💪' }
    ]
  },
  {
    id: 'goal',
    type: 'single',
    messages: [
      { kind: 'text', text: 'Boa escolha! E qual é o teu *principal objectivo* com o Pilates na Parede?' }
    ],
    options: [
      { label: 'Trabalhar a barriga', emoji: '🎯' },
      { label: 'Aumentar a força muscular', emoji: '💪' },
      { label: 'Melhorar a flexibilidade', emoji: '🤸' },
      { label: 'Ter um momento para relaxar', emoji: '😌' },
      { label: 'Movimentar-me com mais conforto', emoji: '🧘' }
    ]
  },
  {
    id: 'name',
    type: 'name',
    messages: [
      { kind: 'text', text: 'Adorei saber isso! Antes de continuarmos, *como te chamas?*\n_Escreve apenas o teu primeiro nome na barra abaixo._' }
    ]
  },
  {
    id: 'intro-voice',
    type: 'single',
    messages: [
      {
        kind: 'text',
        text: (a) => `Muito prazer, *${a.name}*! Eu sou a Professora *Fernanda Martins* 💛`
      },
      {
        kind: 'text',
        text: (a) => `Fico muito feliz por teres dado este passo, ${a.name}. Mais de *+750 mulheres* já fizeram o meu desafio de 21 dias de Pilates na Parede em casa.`
      },
      {
        kind: 'text',
        text: 'Diz-me só uma coisa: já praticaste Pilates antes?'
      }
    ],
    options: [
      { label: 'Sim, pratico regularmente', emoji: '🏅' },
      { label: 'Já experimentei algumas vezes', emoji: '🙂' },
      { label: 'Nunca fiz Pilates', emoji: '🌱' }
    ]
  },
  {
    id: 'experience-reply',
    type: 'single',
    when: (a) => a['intro-voice'] === 'Nunca fiz Pilates',
    messages: [
      {
        kind: 'text',
        text: (a) => `Não estás sozinha, ${a.name} 💛 *84,7% das nossas alunas* começaram do zero, em casa, e ganharam confiança aula a aula — mesmo sem nenhuma experiência prévia.`
      },
      {
        kind: 'text',
        text: 'Como descreverias o teu dia típico?'
      }
    ],
    options: [
      { label: 'Passo a maior parte do dia sentada', emoji: '💻' },
      { label: 'Movimento-me de vez em quando', emoji: '🚶' },
      { label: 'Passo boa parte do dia de pé', emoji: '👣' }
    ]
  },
  {
    id: 'day',
    type: 'single',
    when: (a) => a['intro-voice'] !== 'Nunca fiz Pilates',
    messages: [
      { kind: 'text', text: 'Excelente! Como descreverias o teu dia típico?' }
    ],
    options: [
      { label: 'Passo a maior parte do dia sentada', emoji: '💻' },
      { label: 'Movimento-me de vez em quando', emoji: '🚶' },
      { label: 'Passo boa parte do dia de pé', emoji: '👣' }
    ]
  },
  {
    id: 'flexibility',
    type: 'single',
    messages: [
      { kind: 'text', text: 'E como sentes a tua *flexibilidade* hoje? (Não precisas de testar nenhum movimento agora.)' }
    ],
    options: [
      { label: 'Sou flexível', emoji: '💃' },
      { label: 'Sou mais ou menos flexível', emoji: '🙂' },
      { label: 'Tenho pouca flexibilidade', emoji: '🌱' }
    ]
  },
  {
    id: 'comfort',
    type: 'multi',
    exclusive: ['Nenhuma destas zonas'],
    messages: [
      { kind: 'text', text: 'Há alguma zona que precise de *mais atenção* ao treinares?\n_Selecciona todas as que se aplicam._' }
    ],
    options: [
      { label: 'Ombros', emoji: '🤷‍♀️' },
      { label: 'Joelhos', emoji: '🦵' },
      { label: 'Costas', emoji: '🔙' },
      { label: 'Pés ou tornozelos', emoji: '🦶' },
      { label: 'Nenhuma destas zonas', emoji: '✅' }
    ]
  },
  {
    id: 'body',
    type: 'single',
    messages: [
      { kind: 'text', text: 'Como descreves o teu corpo hoje?' }
    ],
    options: [
      { label: 'Magro', emoji: '🌿' },
      { label: 'Médio', emoji: '✨' },
      { label: 'Meio pesado', emoji: '🌤️' },
      { label: 'Excesso de peso', emoji: '💪' }
    ]
  },
  {
    id: 'desire',
    type: 'single',
    messages: [
      { kind: 'text', text: (a) => `Obrigada pela sinceridade, ${a.name}. E como gostarias de te sentir no teu corpo?` }
    ],
    options: [
      { label: 'Mais forte e firme', emoji: '💪' },
      { label: 'Com mais liberdade de movimento', emoji: '🤸' },
      { label: 'Mais confiante', emoji: '😊' },
      { label: 'Com mais energia para o dia a dia', emoji: '⚡' }
    ]
  },
  {
    id: 'activity',
    type: 'single',
    messages: [
      { kind: 'text', text: 'Com que frequência fazes exercício actualmente?' }
    ],
    options: [
      { label: 'Quase todos os dias', emoji: '🔥' },
      { label: 'Algumas vezes por semana', emoji: '👟' },
      { label: 'Algumas vezes por mês', emoji: '🚶‍♀️' },
      { label: 'Ainda não tenho uma rotina', emoji: '🛋️' }
    ]
  },
  {
    id: 'barriers',
    type: 'multi',
    exclusive: ['Nenhum destes motivos'],
    messages: [
      { kind: 'text', text: 'O que mais te dificultou manter uma rotina até hoje?\n_Podes escolher mais de uma opção._' }
    ],
    options: [
      { label: 'Falta de tempo', emoji: '⏰' },
      { label: 'Não saber por onde começar', emoji: '🧭' },
      { label: 'Treinos difíceis de acompanhar', emoji: '😓' },
      { label: 'Falta de motivação', emoji: '🔋' },
      { label: 'Não ter um plano organizado', emoji: '📋' },
      { label: 'Nenhum destes motivos', emoji: '✅' }
    ]
  },
  {
    id: 'barriers-reply',
    type: 'single',
    when: (a) => Array.isArray(a.barriers) && a.barriers.some((x) => x !== 'Nenhum destes motivos'),
    messages: [
      {
        kind: 'text',
        text: (a) => `Não és a única, ${a.name} 💛 Muitas das nossas alunas passaram exactamente pelo mesmo antes do Desafio de 21 Dias. É por isso que o plano é feito de aulas curtas e simples de acompanhar, no teu ritmo.`
      },
      { kind: 'text', text: 'Quantas horas dormes, em média, por noite?' }
    ],
    options: [
      { label: 'Menos de 5 horas', emoji: '😴' },
      { label: 'Entre 5 e 6 horas', emoji: '🥱' },
      { label: 'Entre 7 e 8 horas', emoji: '🛌' },
      { label: 'Mais de 8 horas', emoji: '🌙' }
    ]
  },
  {
    id: 'sleep',
    type: 'single',
    when: (a) => !(Array.isArray(a.barriers) && a.barriers.some((x) => x !== 'Nenhum destes motivos')),
    messages: [
      { kind: 'text', text: 'Quantas horas dormes, em média, por noite?' }
    ],
    options: [
      { label: 'Menos de 5 horas', emoji: '😴' },
      { label: 'Entre 5 e 6 horas', emoji: '🥱' },
      { label: 'Entre 7 e 8 horas', emoji: '🛌' },
      { label: 'Mais de 8 horas', emoji: '🌙' }
    ]
  },
  {
    id: 'energy',
    type: 'single',
    messages: [
      { kind: 'text', text: 'E como está a tua energia ao longo do dia?' }
    ],
    options: [
      { label: 'Costumo sentir-me cansada', emoji: '🪫' },
      { label: 'Sinto uma quebra depois do almoço', emoji: '🍽️' },
      { label: 'Varia bastante ao longo do dia', emoji: '📈' },
      { label: 'Sinto-me disposta na maior parte do dia', emoji: '⚡' }
    ]
  },
  {
    id: 'water',
    type: 'single',
    messages: [
      { kind: 'text', text: 'Quanta água costumas beber por dia?' }
    ],
    options: [
      { label: 'Menos de 2 copos', emoji: '🥛' },
      { label: 'Entre 2 e 5 copos', emoji: '🥤' },
      { label: 'Entre 1 e 2 litros', emoji: '💧' },
      { label: 'Mais de 2 litros', emoji: '🌊' },
      { label: 'Não costumo contar', emoji: '🤷‍♀️' }
    ]
  },
  {
    id: 'feelings',
    type: 'single',
    messages: [
      { kind: 'text', text: 'Como te sentes em relação ao teu corpo e às tuas roupas ultimamente?' }
    ],
    options: [
      { label: 'Frustrada porque as roupas não servem bem', emoji: '👗' },
      { label: 'Sem energia e com a barriga inchada', emoji: '😮‍💨' },
      { label: 'Insegura com a falta de tonificação', emoji: '🪞' }
    ]
  },
  {
    id: 'height',
    type: 'slider',
    mode: 'height',
    unit: 'm',
    min: 1.00,
    max: 2.30,
    step: 0.01,
    defaultValue: 1.65,
    title: 'A tua altura',
    helper: 'Arrasta a barra ou usa − e + para ajustar',
    btnPrefix: 'Confirmar altura',
    messages: [
      {
        kind: 'text',
        text: (a) => `Obrigada por partilhares comigo, ${a.name} 💛 Vamos montar o teu plano a pensar exactamente nisso!`
      },
      { kind: 'text', text: 'Qual é a tua *altura* aproximada? Ajusta na barra abaixo em metros:' }
    ]
  },
  {
    id: 'weight',
    type: 'slider',
    mode: 'weight',
    unit: 'kg',
    min: 35,
    max: 220,
    step: 1,
    defaultValue: 74,
    title: 'O teu peso actual',
    helper: 'Arrasta a barra ou usa − e + para ajustar em kg',
    btnPrefix: 'Confirmar peso',
    messages: [
      { kind: 'text', text: 'E qual é o teu *peso actual* aproximado? Ajusta em quilogramas (kg):' }
    ]
  },
  {
    id: 'target',
    type: 'slider',
    mode: 'target',
    unit: 'kg',
    min: 35,
    max: 220,
    step: 1,
    defaultValue: 66,
    title: 'Peso que desejas alcançar',
    helper: 'Arrasta a barra para escolheres a tua meta em kg',
    btnPrefix: 'Confirmar meta',
    messages: [
      {
        kind: 'text',
        text: 'Perfeito! E qual é o *peso que gostarias de alcançar* (a tua meta em quilogramas)?'
      }
    ]
  },
  {
    id: 'minutes',
    type: 'single',
    messages: [
      { kind: 'text', text: 'Quanto tempo por dia consegues reservar para ti?' }
    ],
    options: [
      { label: '10 minutos', emoji: '⚡' },
      { label: '20 minutos', emoji: '⏱️' },
      { label: '30 minutos', emoji: '🕐' },
      { label: '60 minutos', emoji: '🔥' }
    ]
  },
  {
    id: 'days',
    type: 'single',
    messages: [
      { kind: 'text', text: 'E quantos dias por semana consegues manter essa prática?' }
    ],
    options: [
      { label: '1 a 2 dias', emoji: '🌱' },
      { label: '3 a 5 dias', emoji: '📅' },
      { label: 'Todos os dias', emoji: '🔥' }
    ]
  },
  {
    id: 'intensity',
    type: 'single',
    messages: [
      { kind: 'text', text: 'Como preferes começar as aulas?' }
    ],
    options: [
      { label: 'Movimentos simples e ritmo tranquilo', emoji: '🌱' },
      { label: 'Rotina equilibrada', emoji: '🙂' },
      { label: 'Mais desafio, respeitando os limites', emoji: '💪' }
    ]
  },
  {
    id: 'commitment',
    type: 'single',
    messages: [
      {
        kind: 'text',
        text: (a) => `Última pergunta, *${a.name}*! Estás pronta para reservar este tempo para ti e começar a transformar a tua rotina?`
      }
    ],
    options: [
      { label: 'Sim, quero começar o meu desafio hoje!', emoji: '🚀', primary: true },
      { label: 'Sim, estou pronta para cuidar da minha saúde.', emoji: '❤️' }
    ]
  },
  {
    id: 'analysis',
    type: 'analysis',
    durationMs: 4200,
    messages: [
      {
        kind: 'text',
        text: (a) => `Maravilha, ${a.name}! Vou reunir todas as tuas respostas para montar o teu percurso de 21 dias agora mesmo… ⏳`
      }
    ]
  },
  {
    id: 'offer',
    type: 'offer',
    messages: []
  }
];

window.FAQ_ANSWERS = [
  {
    q: 'Preciso de experiência em Pilates?',
    a: 'Não! Podes começar como iniciante. Cada aula mostra os movimentos passo a passo e podes ajustar o ritmo ao teu nível de conforto.'
  },
  {
    q: 'Tenho de pagar todos os meses?',
    a: 'Não. O valor promocional é de *6.990 Kz em pagamento único*, sem mensalidades nem cobranças recorrentes.'
  },
  {
    q: 'Preciso de aparelhos ou ir ao ginásio?',
    a: 'Não precisas de aparelhos! Só precisas de uma parede e espaço livre em casa. Um tapete confortável pode ajudar nos exercícios no chão.'
  },
  {
    q: 'Como recebo o acesso depois de pagar?',
    a: 'Assim que o pagamento for confirmado, recebes as instruções de acesso directamente no *WhatsApp* e no *email* que indicares no checkout.'
  },
  {
    q: 'E se eu não gostar?',
    a: 'Tens *30 dias de garantia* após a compra. Se não ficares satisfeita, podes pedir o reembolso pelo suporte indicado no checkout.'
  }
];
