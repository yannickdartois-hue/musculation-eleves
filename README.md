# Musculation · Élève · CA5 Terminale · Lycée Georges Pompidou

Appli du binôme (ou trinôme) pour le cycle de musculation (9 séances) :

- S1 : questionnaire « Je me situe » et découverte des ateliers ;
- S2-S3 : test 10 RM jugé par le partenaire (+ 1 / No REP), charge max estimée ;
- S4 Tonification, S5 Volume, S6 Puissance : séances préremplies (on ne note que les différences), charges calculées en % et disques à mettre ;
- S7 : choix définitif du mobile et construction du projet (3 à 6 exercices, haut et bas du corps) ; S7-S8 : projet avec ajustements justifiés ;
- S9 : évaluation sur les exercices tirés au sort, choix AFL2/AFL3 et rôle.

Ressentis (note, sensations du mobile) avec contrôle de cohérence, carte coach remplie par le partenaire, alternance « Au tour de … ».

- Envoi au professeur : **QR de séance** (un par binôme et par séance, données de la séance, charges max et projet), lu par l'outil prof `musculation-prof`. Secours : fichier JSON du carnet à déposer dans le Nuage (« Reprendre un carnet » le recharge sur un autre téléphone).
- Contenu : `muscu-donnees.js`, **identique** à celui de `cycle-musculation` (le modifier là-bas puis le recopier).
- Données : sur le téléphone (localStorage), carnet protégé par un code à 4 chiffres (empreinte seulement). L'appli demande au navigateur de conserver ces données (`navigator.storage.persist()`) à la création et à l'ouverture d'un carnet, et invite à l'installer sur l'écran d'accueil (onglet Envoyer, aide « ? ») : sans installation, Safari peut effacer le stockage après quelques jours sans visite.
- Hors ligne : `sw.js` (cache `musculation-eleves-vN`, n'efface que ses propres caches) ; mise à jour par `eps-maj.js`.
- Démo : bouton sur l'accueil ou adresse `?demo`.
- Classe : QR de la classe affiché par l'outil prof `musculation-prof` (liste Pronote, clé du code du cours, lien Nuage) ; les élèves choisissent leurs noms dans la liste. Code du cours : `eps-code.js` (saisie d'une séance ouverte 2 h, en cours).
- Test automatique : `tests/parcours.js` (binôme virtuel sur les 9 séances, contrôles dans `tests/eps-verif.js`).
- Pas encore : transmission en direct par Grist.
