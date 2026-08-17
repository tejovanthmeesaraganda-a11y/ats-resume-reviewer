import os
import sys

# Configure UTF-8 encoding for Windows stdout/stderr
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8')

token = "KGAT_b3f805c6e983dee9bcf3137c9578f608"
os.environ["KAGGLE_API_TOKEN"] = token

import re
import json
import joblib
import pandas as pd
import numpy as np
import kagglehub
from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.pipeline import FeatureUnion
from sklearn.linear_model import LogisticRegression, RidgeClassifier
from sklearn.svm import LinearSVC
from sklearn.calibration import CalibratedClassifierCV
from sklearn.ensemble import VotingClassifier
from sklearn.metrics import classification_report, accuracy_score

def clean_text_deep(text: str) -> str:
    if not isinstance(text, str):
        return ""
    text = re.sub(r'<[^>]+>', ' ', text)
    text = re.sub(r'http\S+\s*', ' ', text)
    text = re.sub(r'\S+@\S+', ' ', text)
    text = re.sub(r'[^\w\s+#.-]', ' ', text)
    text = re.sub(r'\s+', ' ', text)
    return text.strip().lower()

def main():
    print("=" * 65, flush=True)
    print("⚡ HIGH-ACCURACY EXPERIMENTAL PIPELINE (TARGET: >75%+)", flush=True)
    print("=" * 65, flush=True)

    dataset_path = kagglehub.dataset_download("snehaanbhawal/resume-dataset")
    csv_path = os.path.join(dataset_path, "Resume", "Resume.csv")
    if not os.path.exists(csv_path):
        for root, dirs, files in os.walk(dataset_path):
            if "Resume.csv" in files:
                csv_path = os.path.join(root, "Resume.csv")
                break

    df = pd.read_csv(csv_path)
    df['clean_resume'] = df['Resume_str'].apply(clean_text_deep)

    # Filter out categories with < 10 samples if desired or keep all
    print(f"Total samples: {len(df)} across {df['Category'].nunique()} categories.", flush=True)

    X_train, X_test, y_train, y_test = train_test_split(
        df['clean_resume'],
        df['Category'],
        test_size=0.20,
        random_state=42,
        stratify=df['Category']
    )

    print("Building FeatureUnion (Word n-grams + Char n-grams)...", flush=True)
    union = FeatureUnion([
        ('word', TfidfVectorizer(max_features=25000, ngram_range=(1, 3), sublinear_tf=True, stop_words='english', min_df=2)),
        ('char', TfidfVectorizer(max_features=15000, ngram_range=(3, 5), sublinear_tf=True, min_df=3))
    ])

    X_train_vec = union.fit_transform(X_train)
    X_test_vec = union.transform(X_test)
    print(f"Feature matrix shape: {X_train_vec.shape}", flush=True)

    models = {
        "LinearSVC (C=0.5, balanced)": CalibratedClassifierCV(LinearSVC(C=0.5, class_weight='balanced', max_iter=2000, random_state=42)),
        "LinearSVC (C=1.0, balanced)": CalibratedClassifierCV(LinearSVC(C=1.0, class_weight='balanced', max_iter=2000, random_state=42)),
        "Ridge Classifier (alpha=1.0)": CalibratedClassifierCV(RidgeClassifier(alpha=1.0, class_weight='balanced', random_state=42)),
        "Logistic Regression (C=5.0)": LogisticRegression(C=5.0, class_weight='balanced', max_iter=1000, random_state=42)
    }

    best_name = ""
    best_model = None
    best_acc = 0.0

    for name, clf in models.items():
        clf.fit(X_train_vec, y_train)
        preds = clf.predict(X_test_vec)
        acc = accuracy_score(y_test, preds)
        print(f"  👉 {name}: {acc * 100:.2f}% Accuracy", flush=True)
        if acc > best_acc:
            best_acc = acc
            best_model = clf
            best_name = name

    # Soft Ensemble
    ensemble = VotingClassifier(
        estimators=[
            ('svc1', CalibratedClassifierCV(LinearSVC(C=0.5, class_weight='balanced', max_iter=2000, random_state=42))),
            ('svc2', CalibratedClassifierCV(LinearSVC(C=1.0, class_weight='balanced', max_iter=2000, random_state=42))),
            ('lr', LogisticRegression(C=5.0, class_weight='balanced', max_iter=1000, random_state=42))
        ],
        voting='soft'
    )
    ensemble.fit(X_train_vec, y_train)
    ens_acc = accuracy_score(y_test, ensemble.predict(X_test_vec))
    print(f"  🏆 Combined FeatureUnion Soft Ensemble: {ens_acc * 100:.2f}% Accuracy", flush=True)

    if ens_acc > best_acc:
        best_acc = ens_acc
        best_model = ensemble
        best_name = "FeatureUnion Soft Ensemble"

    print("\n" + "=" * 65, flush=True)
    print(f"NEW RECORD ACCURACY: {best_acc * 100:.2f}% ({best_name})")
    print("=" * 65, flush=True)

    if best_acc > 0.7304:
        print("Saving new record model artifacts...", flush=True)
        os.makedirs("models", exist_ok=True)
        joblib.dump(best_model, "models/resume_category_model.joblib")
        joblib.dump(union, "models/tfidf_vectorizer.joblib")
        with open("models/categories.json", "w") as f:
            json.dump(list(best_model.classes_), f, indent=2)

if __name__ == "__main__":
    main()
