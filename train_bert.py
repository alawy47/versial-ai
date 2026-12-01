"""
Optional BERT fine-tuning script for a labelled CSV dataset.
This is a separate advanced experiment; it downloads the selected model on first run.

CSV columns: text,label
Labels accepted: fake/real or 1/0 (1=fake, 0=real).

Example:
    pip install transformers datasets accelerate torch
    python train_bert.py --data data/news.csv --model aubmindlab/bert-base-arabertv02
For English-only data, try: bert-base-uncased
For Arabic data, use an Arabic-pretrained model and an Arabic dataset.
"""
import argparse
import numpy as np
import pandas as pd
from datasets import Dataset
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, precision_recall_fscore_support
from transformers import (
    AutoTokenizer, AutoModelForSequenceClassification,
    TrainingArguments, Trainer
)

def encode_label(v):
    s = str(v).strip().lower()
    if s in {"fake", "false", "1", "misleading"}: return 1
    if s in {"real", "true", "0", "genuine"}: return 0
    raise ValueError(f"Unknown label: {v}")

def main():
    p = argparse.ArgumentParser()
    p.add_argument("--data", default="data/news.csv")
    p.add_argument("--model", default="bert-base-uncased")
    p.add_argument("--output", default="models/bert_fake_news")
    p.add_argument("--epochs", type=int, default=3)
    p.add_argument("--batch-size", type=int, default=8)
    args = p.parse_args()

    df = pd.read_csv(args.data).dropna(subset=["text", "label"])
    df["text"] = df["text"].astype(str)
    df["labels"] = df["label"].map(encode_label)
    train_df, test_df = train_test_split(
        df[["text", "labels"]], test_size=0.2, random_state=42,
        stratify=df["labels"]
    )
    train_ds = Dataset.from_pandas(train_df.reset_index(drop=True))
    test_ds = Dataset.from_pandas(test_df.reset_index(drop=True))

    tokenizer = AutoTokenizer.from_pretrained(args.model)
    def tokenize(batch):
        return tokenizer(batch["text"], truncation=True, padding="max_length", max_length=256)
    train_ds = train_ds.map(tokenize, batched=True)
    test_ds = test_ds.map(tokenize, batched=True)
    train_ds = train_ds.remove_columns(["text"])
    test_ds = test_ds.remove_columns(["text"])
    train_ds.set_format("torch")
    test_ds.set_format("torch")

    model = AutoModelForSequenceClassification.from_pretrained(args.model, num_labels=2)
    def metrics(eval_pred):
        logits, labels = eval_pred
        preds = np.argmax(logits, axis=-1)
        precision, recall, f1, _ = precision_recall_fscore_support(
            labels, preds, average="binary", zero_division=0
        )
        return {"accuracy": accuracy_score(labels, preds),
                "precision": precision, "recall": recall, "f1": f1}

    training_args = TrainingArguments(
        output_dir=args.output,
        num_train_epochs=args.epochs,
        per_device_train_batch_size=args.batch_size,
        per_device_eval_batch_size=args.batch_size,
        evaluation_strategy="epoch",
        save_strategy="epoch",
        load_best_model_at_end=True,
        metric_for_best_model="f1",
        logging_steps=25,
        report_to="none"
    )
    trainer = Trainer(
        model=model, args=training_args,
        train_dataset=train_ds, eval_dataset=test_ds,
        compute_metrics=metrics
    )
    trainer.train()
    print("\nTest metrics:", trainer.evaluate())
    trainer.save_model(args.output)
    tokenizer.save_pretrained(args.output)
    print("Saved BERT model to", args.output)

if __name__ == "__main__":
    main()
