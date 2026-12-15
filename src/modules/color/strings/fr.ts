import type { Dict } from '../../../core/types';

const fr: Dict = {
  title: 'Vision des couleurs',
  blurb: 'Savoir si vous voyez les couleurs autrement (daltonisme).',
  'intro.heading': 'Voyez-vous les couleurs comme la plupart des gens ?',
  'intro.why':
    'Environ 1 garçon ou homme sur 12, et 1 fille ou femme sur 200, voient certaines couleurs autrement. Beaucoup ne le savent jamais. Le savoir aide à l’école, au travail et pour la sécurité. Un changement de la vision des couleurs peut aussi être un signe précoce de maladie des yeux ou de diabète.',
  'intro.how':
    'Vous verrez environ 9 images faites de points de couleur. Chaque image cache un chiffre. Touchez le chiffre que vous voyez.',
  'intro.sampleAria': 'Image d’exemple faite de points, avec le chiffre 5',
  calibration:
    'Les écrans de téléphone ne sont pas réglés pour les couleurs : ce test donne seulement une indication. Un agent de santé peut le confirmer avec des planches imprimées.',
  'setup.heading': 'Préparez-vous',
  'setup.bright': 'Mettez la luminosité de l’écran au maximum.',
  'setup.night': 'Désactivez le mode nuit, le filtre de lumière bleue ou le mode lecture. Ils changent les couleurs.',
  'setup.light': 'Installez-vous à la lumière du jour ou dans une pièce bien éclairée. Pas de lumières colorées.',
  'setup.glasses': 'Mettez vos lunettes si vous en portez.',
  'setup.distance': 'Tenez le téléphone à bout de bras, droit devant vous.',
  'setup.answer':
    'Touchez le chiffre que vous voyez. Si vous ne voyez aucun chiffre, touchez « Je ne vois aucun chiffre ». Ne devinez pas.',
  'setup.go': 'Commencer le test',
  'plate.count': 'Image {n} sur {total}',
  'plate.aria': 'Image de points {n}',
  'plate.ask': 'Quel chiffre voyez-vous ?',
  'plate.digit': 'Chiffre {d}',
  'plate.none': 'Je ne vois aucun chiffre',
  'result.heading': 'Votre résultat',
  'result.normal': 'Vous avez lu assez d’images en couleur. Votre vision des couleurs semble normale.',
  'result.protan':
    'Vous avez manqué plusieurs images rouge-vert. Vous avez peut-être un daltonisme rouge-vert (type rouge faible, « protan »).',
  'result.deutan':
    'Vous avez manqué plusieurs images rouge-vert. Vous avez peut-être un daltonisme rouge-vert (type vert faible, « deutan »).',
  'result.rg': 'Vous avez manqué plusieurs images rouge-vert. Vous avez peut-être un daltonisme rouge-vert.',
  'result.tritan':
    'Vous avez manqué les images bleu-jaune. Cela peut être le signe d’un problème aux yeux. Consultez un agent de santé.',
  'result.both': 'Vous avez manqué des images rouge-vert et bleu-jaune. Consultez un agent de santé pour un examen des yeux.',
  'result.inconclusive':
    'Vous n’avez pas pu lire la première image, que presque tout le monde voit. L’écran ou la lumière posent peut-être problème.',
  'advice.normal': 'Rien à faire. Vous pouvez refaire le test quand vous voulez.',
  'advice.calibration':
    'Les écrans de téléphone ne sont pas réglés pour les couleurs : ce résultat est une indication, pas un diagnostic.',
  'advice.rgCommon':
    'Le daltonisme rouge-vert est fréquent et souvent présent dès la naissance. Il ne s’aggrave pas et ce n’est pas une maladie. Il ne se soigne pas, mais on vit bien avec.',
  'advice.rgSchool':
    'Prévenez l’enseignant. Utilisez des étiquettes ou des motifs, pas seulement des couleurs (cartes, graphiques, crayons de couleur).',
  'advice.rgSafety': 'Repérez les feux de circulation par leur place : le rouge est en haut, le vert en bas.',
  'advice.rgCareers':
    'Certains métiers demandent une vision complète des couleurs (pilote, électricien, certains emplois de conduite et dans l’armée). Renseignez-vous avant de choisir une formation.',
  'advice.confirm': 'Un agent de santé ou une clinique des yeux peut le confirmer avec un test imprimé.',
  'advice.tritanRefer': 'Consultez un agent de santé ou une clinique des yeux dans les prochaines semaines.',
  'advice.tritanCauses':
    'Chez l’adulte, les troubles bleu-jaune peuvent venir du diabète, du glaucome, de la cataracte ou de certains médicaments. Certains se soignent.',
  'advice.screen': 'Augmentez la luminosité, désactivez le mode nuit et utilisez une bonne lumière du jour.',
  'advice.retry': 'Puis refaites le test.',
  'rv.rg': 'Images rouge-vert : {n} sur {total} manquées',
  'rv.by': 'Images bleu-jaune : {n} sur {total} manquées',
  'rv.byMissed': 'Images bleu-jaune manquées : {n}',
  'rv.type.p': 'Profil : rouge faible (protan)',
  'rv.type.d': 'Profil : vert faible (deutan)',
  'rv.type.t': 'Profil : bleu-jaune (tritan)',
  'rv.notDone': 'Test non terminé : la première image n’a pas pu être lue.',
  'metric.ty': 'Vision des couleurs',
  'metric.ty.n': 'normale',
  'metric.ty.p': 'tendance protan (rouge faible)',
  'metric.ty.d': 'tendance deutan (vert faible)',
  'metric.ty.t': 'tendance tritan (bleu-jaune)',
  'metric.e': 'Planches rouge-vert manquées',
  'metric.e.unit': '{v} sur 6',
  'metric.t': 'Planches bleu-jaune manquées',
};

export default fr;
