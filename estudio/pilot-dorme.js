// FEFO Estúdio de Clipes — Roteiro Piloto: "Dorme, Dorme, Meu Bem" (2:00 / 90 BPM)
(function (global) {
  'use strict';

  function createProject() {
    return {
      version: 1,
      title: 'Dorme, Dorme, Meu Bem (Clipe Oficial)',
      duration: 120,
      bpm: 90,
      calmMotion: true,
      showSubtitles: true,
      subtitleStyle: 'star_bounce',
      subtitlePos: 'bottom',
      subtitleSize: 'md',
      aspect: '16:9',
      audioUrl: 'assets/audio/dorme_dorme_meu_bem.mp3',
      audioName: 'dorme_dorme_meu_bem.mp3',
      outroTransition: 'iris',
      outroDuration: 2.5,
      customActors: [],
      customProps: [],
      tracks: {
        scenarios: [
          {
            id: 'sc_1',
            start: 0,
            end: 28,
            scenario: 'quarto_ninar',
            todStart: 0.36,
            todEnd: 0.94,
            transition: 'fade',
            transDur: 1.0
          },
          {
            id: 'sc_2',
            start: 28,
            end: 79,
            scenario: 'quarto_ninar',
            todStart: 0.94,
            todEnd: 1.0,
            transition: 'cut',
            transDur: 0
          },
          {
            id: 'sc_3',
            start: 79,
            end: 90,
            scenario: 'ceu_sonhos',
            todStart: 1.0,
            todEnd: 1.0,
            transition: 'fade',
            transDur: 1.1
          },
          {
            id: 'sc_4',
            start: 90,
            end: 120,
            scenario: 'quarto_ninar',
            todStart: 1.0,
            todEnd: 1.0,
            transition: 'fade',
            transDur: 1.0
          }
        ],
        camera: [
          { id: 'cam_1', start: 0,   end: 16,  zoomStart: 1.0,  zoomEnd: 1.06, panXStart: 0,     panXEnd: 0,     panYStart: 0,    panYEnd: 0,     label: 'Plano Aberto Quarto' },
          { id: 'cam_2', start: 16,  end: 46,  zoomStart: 1.06, zoomEnd: 1.12, panXStart: 0,     panXEnd: 0,     panYStart: 0,    panYEnd: 0.03,  label: 'Chegada & Aconchego' },
          { id: 'cam_3', start: 46,  end: 62,  zoomStart: 1.12, zoomEnd: 1.28, panXStart: -0.06, panXEnd: -0.10, panYStart: 0.04, panYEnd: 0.06,  label: 'Close Boa Noite FEFO' },
          { id: 'cam_4', start: 62,  end: 79,  zoomStart: 1.24, zoomEnd: 1.04, panXStart: -0.08, panXEnd: 0,     panYStart: 0.05, panYEnd: 0.02,  label: 'Abre para Cama + FEFO' },
          { id: 'cam_5', start: 79,  end: 90,  zoomStart: 1.04, zoomEnd: 1.14, panXStart: 0,     panXEnd: 0,     panYStart: 0,    panYEnd: -0.04, label: 'Ponte Céu & Lua' },
          { id: 'cam_6', start: 90,  end: 108, zoomStart: 1.10, zoomEnd: 1.08, panXStart: 0,     panXEnd: 0,     panYStart: 0.02, panYEnd: 0.03,  label: 'Cafuné & Sonho' },
          { id: 'cam_7', start: 108, end: 120, zoomStart: 1.08, zoomEnd: 0.96, panXStart: 0,     panXEnd: 0,     panYStart: 0.02, panYEnd: 0,     label: 'Zoom Out Final' }
        ],
        fefo: [
          {
            id: 'ff_1', start: 16, end: 27.5,
            move: 'waddle', expr: 1, facing: -1,
            xStart: -0.58, yStart: 0.02, scaleStart: 0.94,
            xEnd: -0.18,   yEnd: 0.02,   scaleEnd: 0.94,
            zLayer: 'front', particles: 'none', label: 'FEFO entra andando'
          },
          {
            id: 'ff_2', start: 27.5, end: 46,
            move: 'sit', expr: 2, facing: -1,
            xStart: -0.18, yStart: 0.02, scaleStart: 0.96,
            xEnd: -0.18,   yEnd: 0.02,   scaleEnd: 0.96,
            zLayer: 'front', particles: 'notes', label: 'Senta embalando'
          },
          {
            id: 'ff_3', start: 46, end: 62,
            move: 'wave', expr: 4, facing: -1,
            xStart: -0.18, yStart: 0.02, scaleStart: 1.0,
            xEnd: -0.16,   yEnd: 0.02,   scaleEnd: 1.02,
            zLayer: 'front', particles: 'none', label: 'Sorri e dá boa noite'
          },
          {
            id: 'ff_4', start: 62, end: 79,
            move: 'love', expr: 3, facing: -1,
            xStart: -0.16, yStart: 0.02, scaleStart: 0.98,
            xEnd: -0.14,   yEnd: 0.02,   scaleEnd: 0.98,
            zLayer: 'front', particles: 'hearts', label: 'Acompanha dormindo'
          },
          {
            id: 'ff_5', start: 79, end: 90,
            move: 'love', expr: 2, facing: 1,
            xStart: -0.08, yStart: -0.05, scaleStart: 0.92,
            xEnd: 0.0,     yEnd: -0.07, scaleEnd: 0.95,
            zLayer: 'front', particles: 'notes', label: 'Paz no Céu e Mar'
          },
          {
            id: 'ff_6', start: 90, end: 103,
            move: 'love', expr: 14, facing: -1,
            xStart: -0.15, yStart: 0.02, scaleStart: 0.98,
            xEnd: -0.15,   yEnd: 0.02,   scaleEnd: 0.98,
            zLayer: 'front', particles: 'hearts', label: 'Cafuné carinhoso'
          },
          {
            id: 'ff_7', start: 103, end: 120,
            move: 'sleep', expr: 10, facing: -1,
            xStart: -0.16, yStart: 0.04, scaleStart: 0.98,
            xEnd: -0.16,   yEnd: 0.04,   scaleEnd: 0.98,
            zLayer: 'front', particles: 'sleep', label: 'Dorme com a criança'
          }
        ],
        actors: [
          {
            id: 'ac_1', start: 0, end: 28,
            actorId: 'crianca_piloto', poseId: 'cama_acordada', motion: 'idle', facing: 1,
            xStart: 0.20, yStart: 0.02, scaleStart: 1.05,
            xEnd: 0.20,   yEnd: 0.02,   scaleEnd: 1.05,
            zLayer: 'mid', label: 'Criança na caminha'
          },
          {
            id: 'ac_2', start: 28, end: 62,
            actorId: 'crianca_piloto', poseId: 'cama_sonolenta', motion: 'idle', facing: 1,
            xStart: 0.20, yStart: 0.02, scaleStart: 1.05,
            xEnd: 0.20,   yEnd: 0.02,   scaleEnd: 1.05,
            zLayer: 'mid', label: 'Fechando os olhinhos'
          },
          {
            id: 'ac_3', start: 62, end: 79,
            actorId: 'crianca_piloto', poseId: 'cama_dormindo', motion: 'idle', facing: 1,
            xStart: 0.20, yStart: 0.02, scaleStart: 1.05,
            xEnd: 0.20,   yEnd: 0.02,   scaleEnd: 1.05,
            zLayer: 'mid', label: 'Dormindo tranquilo'
          },
          {
            id: 'ac_4', start: 90, end: 120,
            actorId: 'crianca_piloto', poseId: 'cama_dormindo', motion: 'idle', facing: 1,
            xStart: 0.20, yStart: 0.02, scaleStart: 1.05,
            xEnd: 0.20,   yEnd: 0.02,   scaleEnd: 1.05,
            zLayer: 'mid', label: 'Sonhando em paz'
          }
        ],
        props: [
          {
            id: 'pr_1', start: 79, end: 90,
            propId: 'lua_cheia', enterEffect: 'fade',
            xStart: 0.25, yStart: -0.20, scaleStart: 1.15,
            xEnd: 0.25,   yEnd: -0.22, scaleEnd: 1.15,
            opacity: 0.96, zLayer: 'back', label: 'Lua Cheia'
          },
          {
            id: 'pr_2', start: 90, end: 100,
            propId: 'nuvem_sonho_estrelas', enterEffect: 'pop',
            xStart: 0.22, yStart: -0.25, scaleStart: 0.96,
            xEnd: 0.22,   yEnd: -0.25, scaleEnd: 0.96,
            opacity: 0.95, zLayer: 'front', label: 'Sonho Estrelado'
          },
          {
            id: 'pr_3', start: 100, end: 108,
            propId: 'nuvem_sonho_sol', enterEffect: 'pop',
            xStart: 0.22, yStart: -0.25, scaleStart: 0.98,
            xEnd: 0.22,   yEnd: -0.25, scaleEnd: 0.98,
            opacity: 0.96, zLayer: 'front', label: 'Sol de Amanhã'
          },
          {
            id: 'pr_4', start: 112.5, end: 120,
            propId: 'logo_fefo', enterEffect: 'fade',
            xStart: 0, yStart: -0.28, scaleStart: 0.90,
            xEnd: 0,   yEnd: -0.28, scaleEnd: 0.90,
            opacity: 0.95, zLayer: 'front', label: 'Logo Final FEFO'
          }
        ],
        lyrics: [
          { id: 'ly_1',  start: 0,     end: 11.5, text: '♪ Dorme, Dorme, Meu Bem ♪' },
          { id: 'ly_2',  start: 11.5,  end: 16.5, text: 'O sol se escondeu lá no céu devagar' },
          { id: 'ly_3',  start: 16.5,  end: 20.5, text: 'As estrelinhas começam a brilhar' },
          { id: 'ly_4',  start: 20.5,  end: 24.5, text: 'O FEFO chegou pra te acompanhar' },
          { id: 'ly_5',  start: 24.5,  end: 28.0, text: 'Na caminha é hora de descansar' },
          { id: 'ly_6',  start: 28.0,  end: 32.5, text: 'Ei, dorme, dorme, meu bem' },
          { id: 'ly_7',  start: 32.5,  end: 36.5, text: 'Com o FEFO também' },
          { id: 'ly_8',  start: 36.5,  end: 41.0, text: 'Fecha os olhinhos, sonhar é bom' },
          { id: 'ly_9',  start: 41.0,  end: 46.0, text: 'Vem dormir com um lindo som' },
          { id: 'ly_10', start: 46.0,  end: 50.0, text: 'O vento lá fora vem sussurrar' },
          { id: 'ly_11', start: 50.0,  end: 54.0, text: 'Canções de ninar pra te embalar' },
          { id: 'ly_12', start: 54.0,  end: 58.0, text: 'O FEFO sorri, dá boa noite e diz' },
          { id: 'ly_13', start: 58.0,  end: 62.0, text: 'Durma tranquilo, sonhe feliz' },
          { id: 'ly_14', start: 62.0,  end: 66.5, text: 'Dorme, dorme, meu bem' },
          { id: 'ly_15', start: 66.5,  end: 70.5, text: 'Com o FEFO também' },
          { id: 'ly_16', start: 70.5,  end: 74.5, text: 'Fecha os olhinhos, sonhar é bom' },
          { id: 'ly_17', start: 74.5,  end: 79.0, text: 'Vem dormir com um lindo som' },
          { id: 'ly_18', start: 79.0,  end: 83.0, text: 'No céu tem lua, no mar tem luz' },
          { id: 'ly_19', start: 83.0,  end: 87.0, text: 'Te cobre com sua paz e azul' },
          { id: 'ly_20', start: 87.0,  end: 91.0, text: 'Conta uma história, faz um cafuné' },
          { id: 'ly_21', start: 91.0,  end: 95.0, text: 'E canta baixinho só pra você' },
          { id: 'ly_22', start: 95.0,  end: 99.5, text: 'Dorme, dorme, meu bem' },
          { id: 'ly_23', start: 99.5,  end: 103.5,text: 'Com o FEFO também' },
          { id: 'ly_24', start: 103.5, end: 107.5,text: 'Amanhã o sol vai te chamar' },
          { id: 'ly_25', start: 107.5, end: 112.0,text: 'Mas agora é hora de sonhar' },
          { id: 'ly_26', start: 112.0, end: 116.0,text: 'Boa noite, criançada...' },
          { id: 'ly_27', start: 116.0, end: 120.0,text: 'O FEFO vai te ninar' }
        ]
      }
    };
  }

  global.FefoPilotDorme = {
    createProject
  };
})(window);
