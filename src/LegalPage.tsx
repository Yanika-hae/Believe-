import { LEGAL_VERSION, PUBLISHER } from './legal'
import { AFFILIATE_NOTICE } from './features/shopping/catalog'
import type { P } from './ui'

const TODO = <em>à renseigner par l’éditeur avant toute mise en ligne publique (fichier src/legal.ts)</em>
const v = (x: string) => x || TODO

/**
 * Pages légales : Mentions légales (LCEN), CGU (DSA), CGV (Code de la consommation), Politique de confidentialité (RGPD, zéro cookie),
 * affiliation et publicité, transparence sur l'IA (règlement européen). Modèle à faire relire par un juriste avant publication publique.
 * Adresses directes : #/legal/mentions, #/legal/cgu, #/legal/cgv, #/legal/confidentialite, #/legal/affiliation, #/legal/ia.
 */
export default function Legal({ sub }: Partial<P>) {
  const open = (id: string, def = false) => (sub ? sub === id : def)
  return (
    <>
      <h1>Informations légales</h1>
      <p className="mut">Version du {LEGAL_VERSION}. Ces textes décrivent ce que fait réellement l’application ; ils sont un modèle à faire relire par un juriste avant une mise en ligne publique.</p>
      <p><b>Éditeur :</b> {v(PUBLISHER.nom)}.<br /><b>Contact :</b> {v(PUBLISHER.contact)}.<br /><b>Hébergeur :</b> {PUBLISHER.hebergeur}.</p>

      <details id="mentions" open={open('mentions')}>
        <summary>Mentions légales</summary>
        <ul>
          <li><b>Éditeur :</b> {v(PUBLISHER.nom)}, {v(PUBLISHER.forme)}.</li>
          <li><b>Siège social :</b> {v(PUBLISHER.siege)}.</li>
          <li><b>Immatriculation :</b> {v(PUBLISHER.rcs)} ; <b>TVA intracommunautaire :</b> {v(PUBLISHER.tva)}.</li>
          <li><b>Directeur ou directrice de la publication :</b> {v(PUBLISHER.directeur)}.</li>
          <li><b>Contact et support :</b> {v(PUBLISHER.contact)} ; <b>données personnelles :</b> {v(PUBLISHER.privacy)}.</li>
          <li><b>Hébergement :</b> {PUBLISHER.hebergeur}.</li>
        </ul>
      </details>

      <details id="cgu" open={open('cgu', true)}>
        <summary>Conditions d’utilisation</summary>
        <ol>
          <li><b>Objet.</b> Believe est un outil de suivi personnel : habitudes, sport, santé au quotidien, notes, vie spirituelle, bibliothèque et entraînement à l’éloquence.</li>
          <li><b>Ce que Believe n’est pas.</b> Believe ne fournit aucun avis médical, diététique, psychologique, juridique ni autorité spirituelle. Les calculs (IMC, métabolisme de base, calories, cycle, récupération) sont des estimations. En cas de douleur, de malaise, de trouble alimentaire ou de détresse, contactez un professionnel de santé ou les urgences (112 en Europe ; en France, 15 pour le SAMU et 3114 pour la prévention du suicide).</li>
          <li><b>Contenus générés par IA.</b> Les réponses du Compagnon Believe, les fiches de livres générées, les questions de quiz générées et les images de plats générées peuvent contenir des erreurs. Elles sont toujours signalées « Conseil du Compagnon ». Vérifiez avant de vous y fier.</li>
          <li><b>Votre responsabilité.</b> Vous utilisez l’application sous votre responsabilité, y compris pour le sport (écoutez votre corps, consultez un médecin avant un effort intense) et la sécurité de votre appareil (le PIN ne remplace pas le verrouillage de votre téléphone).</li>
          <li><b>Vos contenus.</b> Vos notes, enregistrements et données restent les vôtres. Believe n’en revendique aucun droit.</li>
          <li><b>Œuvres tierces.</b> Les livres et vidéos sont présentés via les sources officielles et légales (liens de lecture ou d’écoute, lecteur YouTube intégré). Believe ne télécharge ni ne reproduit d’œuvres protégées. Les résumés du catalogue sont rédigés pour Believe, ils ne remplacent pas la lecture.</li>
          <li><b>Disponibilité.</b> Le service est fourni en l’état, sans garantie de disponibilité continue ; les fonctions qui dépendent d’un service externe peuvent être indisponibles.</li>
          <li><b>Âge minimum.</b> Believe est réservé aux personnes de 18 ans ou plus. L’accès n’est ouvert qu’après la déclaration de votre âge et l’acceptation des conditions d’utilisation et de vente, de la politique de confidentialité, des règles d’usage de l’intelligence artificielle et du traitement de vos données personnelles. Une déclaration d’âge inférieur à 18 ans ferme l’accès et n’enregistre rien. Un compte dont il apparaît qu’il appartient à une personne mineure est supprimé.</li>
          <li><b>Licence sur vos contenus.</b> Vous restez seul propriétaire de ce que vous créez ou téléversez (notes, prières, photos, messages). Vous accordez à Believe une licence non exclusive, gratuite et mondiale, strictement limitée à l’hébergement, à l’affichage et au fonctionnement du service, qui prend fin à la suppression du contenu ou du compte.</li>
          <li><b>Règles de la communauté (DSA).</b> Sont interdits les contenus haineux, diffamatoires, violents, à caractère pornographique, ou qui portent atteinte à la vie privée d’autrui. Chaque story et chaque message comporte les boutons « Signaler » et « Bloquer ». Les signalements sont examinés par l’équipe de modération ; Believe peut masquer un contenu ou suspendre un compte en cas de manquement, après en avoir informé la personne concernée, qui peut contester la décision en écrivant à {v(PUBLISHER.contact)}.</li>
          <li><b>Compte en ligne.</b> Le compte (connexion Google ou Apple) est facultatif. Vous pouvez le supprimer à tout moment depuis votre profil, en un geste confirmé ; la suppression est immédiate et définitive.</li>
        </ol>
      </details>

      <details id="cgv" open={open('cgv')}>
        <summary>Conditions générales de vente (Believe Pro)</summary>
        <ol>
          <li><b>Offre.</b> Believe Pro, abonnement mensuel à 7,99 € TTC ou annuel à 59,99 € TTC, donne accès aux fonctions décrites sur l’écran d’abonnement. Les prix sont indiqués en euros toutes taxes comprises.</li>
          <li><b>Paiement.</b> Sur le Web, le paiement est traité par Stripe (certifié PCI-DSS niveau 1) ; sur iPhone et Android, par l’App Store d’Apple ou Google Play. Believe ne collecte, ne voit et ne conserve aucune donnée bancaire (numéro de carte, date d’expiration, cryptogramme) ; seuls un identifiant technique de client et l’état de l’abonnement sont conservés.</li>
          <li><b>Durée et reconduction.</b> L’abonnement est conclu pour un mois ou un an et se renouvelle tacitement pour la même durée. Pour l’abonnement annuel, un rappel est adressé avant l’échéance, conformément à l’article L.215-1 du Code de la consommation.</li>
          <li><b>Droit de rétractation.</b> Pour un abonnement souscrit sur le Web, vous disposez de 14 jours pour vous rétracter. Si vous demandez expressément l’accès immédiat à Believe Pro lors de la souscription, vous renoncez à ce droit dès le début de l’exécution (Code de la consommation, art. L.221-28). Sur mobile, les règles de remboursement d’Apple et de Google s’appliquent.</li>
          <li><b>Résiliation en 3 clics.</b> Web : Profil, puis « Gérer mon abonnement », puis « Annuler » (portail Stripe). Mobile : réglages des abonnements de l’App Store ou de Google Play. L’accès Pro reste ouvert jusqu’à la fin de la période payée.</li>
          <li><b>Parrainage.</b> Une invitation acceptée offre 14 jours de Believe Pro au parrain et au filleul, sans engagement ni moyen de paiement.</li>
          <li><b>Médiation.</b> En cas de litige non résolu avec le service client ({v(PUBLISHER.contact)}), vous pouvez recourir gratuitement au médiateur de la consommation : {v(PUBLISHER.mediateur)} (articles L.612-1 et suivants du Code de la consommation).</li>
        </ol>
      </details>

      <details id="confidentialite" open={open('confidentialite')}>
        <summary>Politique de confidentialité</summary>
        <p><b>Principe.</b> Sans compte, vos données sont enregistrées sur votre appareil (stockage du navigateur et IndexedDB). Avec un compte en ligne (facultatif), elles sont aussi sauvegardées dans une base de données chiffrée et hébergée dans l’Union européenne, pour la synchronisation entre vos appareils ; vous seul y avez accès. Rien n’est envoyé à un service externe sans une action de votre part (envoi d’une question, d’une photo, lancement d’une recherche ou d’une dictée) et, pour l’IA, les photos et la dictée vocale, sans votre accord préalable.</p>
        <table className="t">
          <thead><tr><th>Donnée</th><th>Où elle est conservée</th><th>Envoyée à un tiers ?</th></tr></thead>
          <tbody>
            <tr><td>Profil, habitudes, tâches, notes, prières, livres, scores, réglages</td><td>Sur l’appareil</td><td>Non</td></tr>
            <tr><td>Poids, repas, eau, sommeil, cycle ou récupération (données de santé)</td><td>Sur l’appareil, après votre accord « Santé et poids »</td><td>Non (sauf si vous cochez « inclure mon contexte » dans Compagnon Believe : âge, taille, poids, niveau)</td></tr>
            <tr><td>Enregistrements audio</td><td>Sur l’appareil (IndexedDB)</td><td>Non</td></tr>
            <tr><td>Position GPS</td><td>Lue pendant la séance, tracé gardé en mémoire ; seul le résumé est enregistré</td><td>Non</td></tr>
            <tr><td>Mouvement (podomètre)</td><td>Total de pas du jour</td><td>Non</td></tr>
            <tr><td>Rappels de tâches (si vous les activez)</td><td>Sur l’appareil : le calcul se fait dans l’application, sans serveur de notifications. Le titre de la tâche est affiché par le système de l’appareil, remplacé par un texte neutre en mode discret ou sous l’écran du PIN</td><td>Non</td></tr>
            <tr><td>Questions au Compagnon Believe, photos de plats ou de frigo (réduites sur l’appareil), notes soumises à l’IA après relecture, texte de recherche</td><td>Non conservés par Believe</td><td>Oui : serveur Believe, puis Google (API Gemini) ; recherche : YouTube, Open Library, Google Books, Gutenberg, LibriVox</td></tr>
            <tr><td>Titre et ingrédients d’une recette, si vous demandez l’image du plat</td><td>Non conservés par Believe ; l’image reçue reste en mémoire le temps de la liste de recettes, elle n’est jamais enregistrée</td><td>Oui : serveur Believe, puis Google (API Gemini, modèle d’image)</td></tr>
            <tr><td>Lecture vidéo et couvertures de livres</td><td>—</td><td>Oui : YouTube (domaine sans cookies) et sites des catalogues reçoivent votre adresse IP à l’affichage</td></tr>
            <tr><td>Compte en ligne (si vous en créez un) : adresse e-mail, nom, habitudes, planning, consentements</td><td>Base de données Believe (Supabase, Union européenne)</td><td>Non (hébergeur seulement)</td></tr>
            <tr><td>Données de santé et prières, avec un compte</td><td>Base de données Believe, seulement avec votre consentement explicite (santé, prières) ; les prières y sont chiffrées par votre appareil et illisibles par Believe</td><td>Non</td></tr>
            <tr><td>Amis (code ami, relations) et prénom affiché à vos amies</td><td>Base de données Believe (Supabase, Union européenne) ; seul votre prénom est montré, jamais votre e-mail</td><td>Non (hébergeur seulement)</td></tr>
            <tr><td>Stories (photo ou vidéo), réduites et dépouillées de leurs métadonnées sur votre appareil avant l’envoi</td><td>Stockage privé de Believe, lisible par vos amies seulement, par des adresses temporaires de 5 minutes ; effacées sous 24 heures</td><td>Non (hébergeur seulement)</td></tr>
            <tr><td>Messages privés et de groupe</td><td>Base de données Believe, lisibles par les membres de la conversation ; protégés en transit (HTTPS) et au repos</td><td>Non (hébergeur seulement)</td></tr>
            <tr><td>Signalements et décisions de modération</td><td>Base de données Believe, 12 mois au plus ; l’identité de qui signale n’est jamais transmise à la personne signalée</td><td>Non</td></tr>
            <tr><td>Pas du jour lus dans Apple Santé ou Health Connect (application mobile, lecture seule)</td><td>Sur l’appareil, après votre accord « Santé et sport » ; Believe n’écrit rien dans Santé</td><td>Non</td></tr>
            <tr><td>Objectif, niveau, durée et lieu demandés au coaching sportif (aucune donnée de santé)</td><td>Non conservés par Believe</td><td>Oui : serveur Believe, puis Google (API Gemini) pour préparer la séance</td></tr>
            <tr><td>Titre et auteur d’un livre demandés pour une fiche (Believe Pro)</td><td>La fiche créée est ajoutée à la Bibliothèque, sans lien avec votre compte</td><td>Oui : serveur Believe, puis Google (API Gemini)</td></tr>
            <tr><td>Dernière connexion (purge des comptes inactifs depuis 3 ans)</td><td>Base de données Believe, une date par compte</td><td>Non</td></tr>
            <tr><td>Abonnement Believe Pro</td><td>Identifiant client Stripe et état de l’abonnement ; aucune donnée bancaire</td><td>Oui : Stripe (Web) ou Apple / Google via RevenueCat (mobile)</td></tr>
            <tr><td>Dictée vocale de vos questions au Compagnon Believe (si vous l’activez ; une phrase à chaque appui sur « Dicter »)</td><td>Believe ne garde aucun son. Le texte reconnu est ajouté au champ de votre question, sur l’appareil, et ne part vers l’IA que si vous appuyez sur « Envoyer »</td><td>Oui, par le navigateur et non par Believe : selon le navigateur et l’appareil, le son est envoyé à Google (Chrome) ou à Apple (Safari) pour être transcrit. Believe ne reçoit que le texte</td></tr>
          </tbody>
        </table>
        <p><b>Bases légales.</b> Votre consentement (RGPD art. 6.1.a et, pour les données de santé, art. 9.2.a), que vous pouvez retirer à tout moment dans la rubrique 5 ; la sécurité du service (limitation des abus, contrôle d’accès).</p>
        <p><b>Durées.</b></p>
        <table className="t">
          <thead><tr><th>Catégorie</th><th>Durée de conservation</th></tr></thead>
          <tbody>
            <tr><td>Compte, habitudes, prières, planning</td><td>Tant que le compte est actif ; suppression immédiate par le bouton « Supprimer mon compte et mes données », au plus tard 30 jours après une demande écrite ; purge après 3 ans d’inactivité continue, après notification préalable</td></tr>
            <tr><td>Stories (photos et vidéos)</td><td>Suppression automatique et définitive sous 24 heures, dans la base et dans le stockage des fichiers</td></tr>
            <tr><td>Messagerie</td><td>Tant que la conversation ou le compte existe, ou jusqu’à suppression par vous</td></tr>
            <tr><td>Données de facturation (hors carte bancaire)</td><td>10 ans à compter de la clôture de l’exercice (Code de commerce, art. L.123-22)</td></tr>
            <tr><td>Journaux de sécurité et de modération</td><td>12 mois au plus</td></tr>
          </tbody>
        </table>
        <p>Sur l’appareil, jusqu’à ce que vous les supprimiez. Believe n’écrit aucun journal applicatif des contenus échangés ; l’hébergeur peut conserver des journaux techniques standard (adresse IP, date, adresse appelée). Google conserve les échanges d’IA selon les conditions de l’offre associée à la clé du serveur.</p>
        <p><b>Destinataires et transferts.</b> Supabase et Amazon Web Services (base de données et stockage, Union européenne), Stripe (paiements Web), RevenueCat (abonnements sur mobile), Google (IA, YouTube, Google Books ; reconnaissance vocale de Chrome si vous dictez), Apple (reconnaissance vocale de Safari si vous dictez), Vercel (hébergement), Internet Archive (Open Library), Project Gutenberg, LibriVox. Certains sont situés aux États-Unis : les transferts sont encadrés par le cadre de protection des données UE-États-Unis (Data Privacy Framework) et les clauses contractuelles types de la Commission européenne. L’API payante de Gemini ne réutilise pas vos échanges pour entraîner ses modèles.</p>
        <p><b>Vos droits.</b> Accès et portabilité (export JSON, rubrique 5), rectification (vous modifiez vos données), effacement (« Tout supprimer »), limitation et opposition, retrait du consentement. Pour toute demande qui ne se règle pas dans l’application : {v(PUBLISHER.privacy)}. Vous pouvez saisir la CNIL (cnil.fr).</p>
        <ol>
          <li><b>Accès :</b> copie intégrale de vos données (export du compte en JSON ou CSV, export de l’appareil en JSON).</li>
          <li><b>Rectification :</b> modification directe de votre profil et de vos données dans l’application.</li>
          <li><b>Effacement :</b> « Supprimer mon compte et mes données » (base de données et fichiers) et « Tout supprimer » (appareil).</li>
          <li><b>Portabilité :</b> export structuré (JSON, CSV).</li>
          <li><b>Limitation et opposition :</b> notifications et rappels désactivables à tout moment.</li>
          <li><b>Retrait du consentement (données sensibles) :</b> santé, profil corps et cheveux, prières : cases jamais pré-cochées, révocables dans les réglages sans bloquer le reste de l’application.</li>
          <li><b>Directives après le décès :</b> vous pouvez définir des instructions sur la conservation, l’effacement ou la communication de vos données en écrivant à {v(PUBLISHER.privacy)} (loi Informatique et Libertés, art. 85).</li>
          <li><b>Réclamation :</b> auprès de la CNIL, www.cnil.fr.</li>
        </ol>
        <p><b>Sécurité.</b> Connexion chiffrée (HTTPS), clés d’API conservées uniquement sur le serveur, accès aux fonctions serveur contrôlé, PIN à 4 chiffres haché et salé avec limitation des essais. Le PIN verrouille l’interface : il ne chiffre pas le stockage du navigateur.</p>
        <p><b>Traceurs.</b> Aucun cookie publicitaire, aucune mesure d’audience. Le stockage local sert au fonctionnement. YouTube peut déposer des traceurs lorsque vous lancez une vidéo.</p>
        <p><b>Engagement « zéro cookie ».</b> Believe ne dépose aucun cookie publicitaire ni de profilage, n’intègre aucun traceur tiers et ne lit aucun identifiant publicitaire mobile (IDFA, AAID). Seul un stockage strictement nécessaire est utilisé (session de connexion, langue, cache hors ligne), dispensé de consentement selon les recommandations de la CNIL. Lors d’un paiement sur le Web, la page sécurisée de Stripe utilise ses propres cookies, nécessaires à la lutte contre la fraude.</p>
        <p><b>Partage avec des amis.</b> Il n’a lieu que sur votre action (image ou texte partagé depuis votre appareil). Les données sensibles sont masquées par défaut et certaines ne sont jamais partageables (valeurs de poids, cycle ou récupération, journal alimentaire, sujets de prière, notes, tracé GPS).</p>
      </details>

      <details id="affiliation" open={open('affiliation')}>
        <summary>Affiliation et publicité</summary>
        <p><b>Liens affiliés.</b> Les espaces Recettes & Courses et Shopping Élégance contiennent des liens vers des enseignes partenaires. {AFFILIATE_NOTICE}</p>
        <p><b>Publicité contextuelle.</b> La version gratuite peut présenter des encarts de partenaires, toujours étiquetés « Sponsorisé » ou « Publicité », choisis selon le contexte de la page (sport, bien-être, élégance) et jamais selon votre comportement : aucun cookie de suivi, aucun profilage, aucun identifiant publicitaire. Believe Pro est sans publicité.</p>
      </details>

      <details id="ia" open={open('ia')}>
        <summary>Transparence sur l’intelligence artificielle</summary>
        <ul>
          <li>Compagnon Believe est un système d’intelligence artificielle fondé sur un modèle de Google (API Gemini). Vous échangez avec une machine, pas avec une personne.</li>
          <li>Tout contenu généré (réponses, encouragements, fiches de livres, questions de quiz, conseils, images de plats) est étiqueté « Conseil du Compagnon » et distinct du texte biblique, du catalogue ou de vos propres notes.</li>
          <li>Les images de plats sont des illustrations créées par un modèle d’image de Google, à la demande, d’après le titre et les ingrédients de la recette seulement ; elles portent un filigrane invisible (SynthID) et peuvent différer du plat réel.</li>
          <li>Les réponses peuvent être fausses, incomplètes ou inadaptées. Elles ne remplacent ni un médecin, ni un diététicien, ni un psychologue, ni un conseiller spirituel.</li>
          <li>Aucune décision automatique n’est prise à votre place : les estimations de repas se valident avant d’être ajoutées, les questions générées sont signalées comme non vérifiées.</li>
          <li>Les séances du coaching sportif et les fiches de lecture préparées à la demande sont aussi créées avec l’IA, sous la même étiquette. Les séances ne demandent aucune donnée de santé ; les fiches à la demande ne contiennent aucune citation attribuée à un auteur, qui ne vient que de la rédaction de Believe.</li>
          <li>Vous gardez la maîtrise : l’accord à l’IA et l’accord pour les photos se retirent à tout moment ; aucun envoi n’a lieu sans votre action.</li>
        </ul>
      </details>
      <p><a href="#/5/confidentialite">Retour à la rubrique 5</a></p>
    </>
  )
}
