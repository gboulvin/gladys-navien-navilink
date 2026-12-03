# Navien NaviLink

Pilotez et suivez vos chaudières et chauffe-eau Navien via le cloud NaviLink.

## Installation

Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes, cherchez **Navien NaviLink** et cliquez sur **Installer**. Attendez le démarrage du conteneur.

## Configuration

Ouvrez l'onglet **Configuration** et renseignez :

- **E-mail** et **Mot de passe** du compte de votre application NaviLink ;
- **Unité de votre compte** : l'unité des températures dans l'application NaviLink (converties en °C) ;
- **Intervalle de rafraîchissement** : fréquence de lecture du cloud (60 s minimum) ;
- **Adresse de l'API cloud** : à changer seulement si Navien indique un autre serveur pour votre région.

Enregistrez, puis utilisez **Tester la connexion** : l'intégration indique combien d'appareils elle a trouvés. Allez dans **Découverte** pour les ajouter.

## Appareils

Chaque appareil apparaît comme un appareil Gladys : marche/arrêt, température cible, température d'eau chaude, brûleur actif et code d'erreur.

## Scènes et tableaux de bord

- **Déclencheurs** : _Erreur signalée_ (un appareil signale un nouveau code d'erreur, variable `error_code`) et _Appareil hors ligne_. Chacun part une fois par changement, pas à chaque rafraîchissement.
- **Actions** : _Régler la température cible_ (30 à 70 °C), _Allumer ou éteindre un appareil_ et _Rafraîchir les données_.
- **Widget** _État Navien_ : température d'eau chaude et connexion de chaque appareil, avec un bouton de rafraîchissement.

## Limites

L'intégration passe uniquement par le cloud Navien (pas de mode local) : il faut une connexion internet et votre compte NaviLink. L'API cloud n'est pas documentée officiellement ; si votre région utilise un autre serveur, indiquez-le dans **Adresse de l'API cloud**.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-navien-navilink/issues).
