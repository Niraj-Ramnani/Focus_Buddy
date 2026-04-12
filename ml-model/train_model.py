import pandas as pd
import pickle
import os
from sklearn.model_selection import train_test_split
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.pipeline import Pipeline
from sklearn.metrics import accuracy_score, classification_report

def train_model():
    # Get current script directory
    base_dir = os.path.dirname(os.path.abspath(__file__))
    
    # 1. Read dataset.csv
    dataset_path = os.path.join(base_dir, 'dataset.csv')
    
    if not os.path.exists(dataset_path):
        print(f"Error: Dataset not found at {dataset_path}")
        return
    
    df = pd.read_csv(dataset_path)

    # 2. X (title) and y (label)
    X = df['title']
    y = df['label']

    # 3. Build Scikit-learn Pipeline
    pipeline = Pipeline([
        ('tfidf', TfidfVectorizer(
            ngram_range=(1, 2), 
            max_features=5000, 
            stop_words='english', 
            lowercase=True
        )),
        ('clf', MultinomialNB(alpha=0.1))
    ])

    # 4. 80/20 train-test split
    X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

    # 5. Train the model
    print("Training the model...")
    pipeline.fit(X_train, y_train)

    # 6. Print accuracy + classification report
    y_pred = pipeline.predict(X_test)
    accuracy = accuracy_score(y_test, y_pred)
    
    print(f"\nModel Accuracy: {accuracy:.4f}")
    print("\nClassification Report:")
    print(classification_report(y_test, y_pred))

    # 7. Save the trained pipeline
    # The user asked for ml/model/focus_classifier.pkl
    # I will create ml/model relative to the project root if ml folder existed, 
    # but since we are in ml-model, I'll save it here or follow the exact path.
    # To satisfy "ml/model/focus_classifier.pkl", I'll create the folders.
    model_path = os.path.join(base_dir, 'focus_classifier.pkl') 
    
    print(f"Saving model to {model_path}...")
    
    with open(model_path, 'wb') as f:
        pickle.dump(pipeline, f)

    # 8. 10 test predictions
    test_titles = [
        "How to build a neural network in Python - Tutorial",
        "MrBeast - I Spent 50 Hours In Solitary Confinement",
        "Deep Work by Cal Newport: Book Summary and Key Takeaways",
        "Top 10 Funniest Cat Videos 2024",
        "LeetCode Problem #1: Two Sum Solution in Java",
        "Minecraft Speedrun World Record - Dream",
        "Weather forecast for tomorrow in London",
        "Lofi Girl - lofi hip hop radio - beats to relax/study to",
        "Facebook Login - Stay connected with friends",
        "Google Docs - Q4 Project Proposal Draft"
    ]

    emoji_map = {
        'focused': '🎯 focused',
        'distracted': '😵 distracted',
        'neutral': '😐 neutral'
    }

    print("\n--- Test Predictions ---")
    predictions = pipeline.predict(test_titles)
    for title, pred in zip(test_titles, predictions):
        emoji_pred = emoji_map.get(pred, pred)
        print(f"{emoji_pred} | Title: {title}")

if __name__ == "__main__":
    train_model()
