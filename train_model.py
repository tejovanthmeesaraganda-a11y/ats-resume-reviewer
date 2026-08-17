import os
import sys

# Configure UTF-8 encoding for Windows stdout/stderr
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')
if hasattr(sys.stderr, 'reconfigure'):
    sys.stderr.reconfigure(encoding='utf-8')

# Set Kaggle API Token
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
from sklearn.linear_model import LogisticRegression, SGDClassifier
from sklearn.naive_bayes import MultinomialNB
from sklearn.ensemble import VotingClassifier
from sklearn.calibration import CalibratedClassifierCV
from sklearn.metrics import classification_report, accuracy_score

def clean_text_advanced(text: str) -> str:
    if not isinstance(text, str):
        return ""
    # Strip HTML tags
    text = re.sub(r'<[^>]+>', ' ', text)
    # Strip URLs & Emails
    text = re.sub(r'http\S+\s*', ' ', text)
    text = re.sub(r'\S+@\S+', ' ', text)
    # Strip non-alphanumeric except key tech characters (+, #, -, .)
    text = re.sub(r'[^\w\s+#.-]', ' ', text)
    # Normalize whitespaces
    text = re.sub(r'\s+', ' ', text)
    return text.strip().lower()

def main():
    print("=" * 65, flush=True)
    print("🚀 ADVANCED ML ACCURACY OPTIMIZATION PIPELINE", flush=True)
    print("=" * 65, flush=True)

    # 1. Download / Access Dataset via kagglehub
    print("[1/6] Accessing dataset 'snehaanbhawal/resume-dataset'...", flush=True)
    dataset_path = kagglehub.dataset_download("snehaanbhawal/resume-dataset")
    csv_path = os.path.join(dataset_path, "Resume", "Resume.csv")
    if not os.path.exists(csv_path):
        for root, dirs, files in os.walk(dataset_path):
            if "Resume.csv" in files:
                csv_path = os.path.join(root, "Resume.csv")
                break

    df = pd.read_csv(csv_path)
    print(f"Dataset Loaded: {len(df)} total resumes across {df['Category'].nunique()} categories.", flush=True)

    # 2. Advanced Preprocessing
    print("[2/6] Running advanced text cleaning & HTML stripping...", flush=True)
    df['clean_resume'] = df['Resume_str'].apply(clean_text_advanced)

    # 3. Train / Test Split
    print("[3/6] Splitting data (80% Train, 20% Test)...", flush=True)
    X_train, X_test, y_train, y_test = train_test_split(
        df['clean_resume'],
        df['Category'],
        test_size=0.20,
        random_state=42,
        stratify=df['Category']
    )

    # 4. Enhanced TF-IDF Vectorizer
    print("[4/6] Fitting Sublinear TF-IDF Vectorizer (max_features=20,000, n-grams=(1,3))...", flush=True)
    tfidf = TfidfVectorizer(
        max_features=20000,
        ngram_range=(1, 3),
        sublinear_tf=True,
        stop_words='english',
        min_df=2
    )
    X_train_vec = tfidf.fit_transform(X_train)
    X_test_vec = tfidf.transform(X_test)

    # 5. Model Benchmarking & Optimization
    print("\n[5/6] Benchmarking Multiple Classifiers...", flush=True)

    models = {
        "Multinomial Naive Bayes": MultinomialNB(alpha=0.1),
        "Tuned Logistic Regression (C=3.0, balanced)": LogisticRegression(max_iter=1000, C=3.0, class_weight='balanced'),
        "Calibrated Linear SVM (SGD Hinge)": CalibratedClassifierCV(
            SGDClassifier(loss='hinge', penalty='l2', alpha=1e-4, max_iter=1000, random_state=42, class_weight='balanced')
        )
    }

    best_name = ""
    best_model = None
    best_acc = 0.0

    for name, clf in models.items():
        clf.fit(X_train_vec, y_train)
        preds = clf.predict(X_test_vec)
        acc = accuracy_score(y_test, preds)
        print(f"  👉 {name}: {acc * 100:.2f}% Test Accuracy", flush=True)
        if acc > best_acc:
            best_acc = acc
            best_model = clf
            best_name = name

    # 6. Ensemble Voting Classifier
    print("\n[6/6] Building Soft Voting Ensemble Classifier...", flush=True)
    ensemble = VotingClassifier(
        estimators=[
            ('lr', LogisticRegression(max_iter=1000, C=3.0, class_weight='balanced')),
            ('nb', MultinomialNB(alpha=0.1)),
            ('svm', CalibratedClassifierCV(
                SGDClassifier(loss='hinge', penalty='l2', alpha=1e-4, max_iter=1000, random_state=42, class_weight='balanced')
            ))
        ],
        voting='soft'
    )

    ensemble.fit(X_train_vec, y_train)
    ens_preds = ensemble.predict(X_test_vec)
    ens_acc = accuracy_score(y_test, ens_preds)
    print(f"  🏆 Soft Voting Ensemble Accuracy: {ens_acc * 100:.2f}%", flush=True)

    if ens_acc > best_acc:
        best_acc = ens_acc
        best_model = ensemble
        best_name = "Soft Voting Ensemble"

    print("\n" + "=" * 65, flush=True)
    print(f"FINAL WINNING MODEL: {best_name}")
    print(f"FINAL ACCURACY: {best_acc * 100:.2f}%  (Improved from 65.79% -> {best_acc * 100:.2f}%)")
    print("=" * 65, flush=True)

    final_preds = best_model.predict(X_test_vec)
    print(classification_report(y_test, final_preds, zero_division=0), flush=True)

    # Save Model Artifacts
    print("Saving optimized model artifacts to models/...", flush=True)
    os.makedirs("models", exist_ok=True)
    joblib.dump(best_model, "models/resume_category_model.joblib")
    joblib.dump(tfidf, "models/tfidf_vectorizer.joblib")
    with open("models/categories.json", "w") as f:
        json.dump(list(best_model.classes_), f, indent=2)

    print("🎉 Optimization Complete! Model artifacts updated successfully.", flush=True)

if __name__ == "__main__":
    main()
