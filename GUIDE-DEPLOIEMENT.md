# 🚀 Guide de déploiement pas à pas

Ce guide est fait pour les débutants. Chaque étape est détaillée.

---

## ÉTAPE 1 : Créer un compte GitHub

GitHub, c'est un site qui stocke ton code en ligne (comme un Google Drive pour le code).

1. Va sur **https://github.com**
2. Clique sur **"Sign up"** (en haut à droite)
3. Entre ton email, choisis un mot de passe, et un nom d'utilisateur
4. Vérifie ton email (GitHub t'envoie un code)
5. Tu es inscrit ! ✅

---

## ÉTAPE 2 : Créer un "dépôt" (repository) sur GitHub

Un dépôt, c'est un dossier en ligne qui contient ton projet.

1. Une fois connecté sur GitHub, clique sur le **"+"** en haut à droite
2. Clique sur **"New repository"**
3. Remplis :
   - **Repository name** : `simulateur-acheter-vs-louer`
   - **Description** : `Simulateur financier acheter vs louer`
   - Coche **"Public"**
   - NE coche PAS "Add a README file" (on en a déjà un)
4. Clique sur **"Create repository"**
5. Tu vas voir une page avec des instructions. **Garde cette page ouverte**, on en aura besoin.

---

## ÉTAPE 3 : Envoyer le code sur GitHub

### Option A : Via l'interface web de GitHub (le plus simple)

1. Sur la page de ton dépôt vide, tu vois un lien **"uploading an existing file"**. Clique dessus.
2. **Dézippe** le fichier `simulateur-immo.zip` que je t'ai donné sur ton ordinateur
3. Sélectionne TOUS les fichiers et dossiers du dossier dézippé et fais-les glisser dans la zone de téléchargement de GitHub
4. En bas de la page, clique sur **"Commit changes"**
5. Ton code est en ligne ! ✅

⚠️ **Important** : Assure-toi que les fichiers sont à la racine du dépôt.
Tu dois voir `package.json`, `vite.config.js`, `index.html`, et le dossier `src/` directement quand tu ouvres ton dépôt. S'ils sont dans un sous-dossier `simulateur-immo/`, ça ne marchera pas sur Vercel.

### Option B : Via le terminal (si tu as Git installé)

Si tu as Git sur ton ordinateur, ouvre un terminal dans le dossier du projet dézippé :

```bash
git init
git add .
git commit -m "Premier envoi du simulateur"
git branch -M main
git remote add origin https://github.com/TON-USERNAME/simulateur-acheter-vs-louer.git
git push -u origin main
```

(Remplace `TON-USERNAME` par ton nom d'utilisateur GitHub)

---

## ÉTAPE 4 : Créer un compte Vercel

Vercel, c'est le service qui va transformer ton code en site web accessible à tout le monde.

1. Va sur **https://vercel.com**
2. Clique sur **"Sign Up"**
3. Choisis **"Continue with GitHub"** (c'est le plus simple !)
4. Autorise Vercel à accéder à ton compte GitHub
5. Tu es inscrit ! ✅

---

## ÉTAPE 5 : Déployer ton site sur Vercel

C'est la partie magique 🎩

1. Sur Vercel, clique sur **"Add New..."** puis **"Project"**
2. Tu vas voir la liste de tes dépôts GitHub
3. Trouve **"simulateur-acheter-vs-louer"** et clique sur **"Import"**
4. Vercel va pré-remplir les paramètres. **Tu n'as rien à changer !**
   - Framework Preset : `Vite` (détecté automatiquement)
   - Build Command : `vite build`
   - Output Directory : `dist`
5. Clique sur **"Deploy"**
6. **Attends 1-2 minutes** pendant que Vercel construit ton site...
7. 🎉 **C'est fait !** Tu vois un écran avec des confettis et un aperçu de ton site

---

## ÉTAPE 6 : Accéder à ton site

Après le déploiement, Vercel te donne une URL comme :

```
https://simulateur-acheter-vs-louer.vercel.app
```

C'est ton site ! Tu peux le partager avec qui tu veux. Il est :
- ✅ En ligne 24h/24
- ✅ Gratuit
- ✅ Avec HTTPS (sécurisé)
- ✅ Rapide (hébergé sur un réseau mondial)

---

## BONUS : Nom de domaine personnalisé

Si tu veux une adresse comme `simulateur-immo.fr` :

1. Achète un nom de domaine sur **https://www.ovh.com/fr/domaines/** (~5-10€/an pour un .fr)
2. Dans Vercel, va dans les **Settings** de ton projet → **Domains**
3. Ajoute ton nom de domaine
4. Vercel te donne les enregistrements DNS à configurer chez OVH
5. Chez OVH, va dans la **Zone DNS** de ton domaine et ajoute les enregistrements
6. Attends quelques minutes à quelques heures (propagation DNS)
7. Ton site est accessible sur ton propre nom de domaine ! 🎉

---

## Modifier ton site plus tard

Quand tu modifies un fichier et que tu le "push" sur GitHub, **Vercel re-déploie automatiquement** ton site en quelques secondes. Tu n'as rien d'autre à faire !

---

## En cas de problème

- **Le build échoue sur Vercel ?** → Vérifie que `package.json` est bien à la racine de ton dépôt GitHub (pas dans un sous-dossier)
- **Page blanche ?** → Ouvre la console du navigateur (F12) pour voir les erreurs
- **Les configs ne se sauvegardent pas ?** → Vérifie que tu n'es pas en navigation privée (localStorage ne fonctionne pas en privé sur certains navigateurs)

---

Bonne chance et amuse-toi bien avec ton simulateur ! 🏠📊
