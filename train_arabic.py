import pandas as pd, numpy as np, joblib, json, time
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.svm import LinearSVC
from sklearn.calibration import CalibratedClassifierCV
from sklearn.metrics import classification_report, confusion_matrix
d=pd.read_csv('/tmp/ar/nahla.csv');d['title']=d.title.fillna('').astype(str);d['text']=d.text.fillna('').astype(str)
d['x']=(d.title+' . '+d.text).str.replace(r'\s+',' ',regex=True).str.strip()
d=d[d.x.str.len()>=60].drop_duplicates('x')
d=pd.concat([g.sample(min(len(g),60000),random_state=1) for _,g in d.groupby('label')])
print(d.label.value_counts().to_dict())
Xtr,Xte,ytr,yte=train_test_split(d.x,d.label,test_size=0.2,random_state=42,stratify=d.label)
p=Pipeline([("tfidf",TfidfVectorizer(lowercase=True,strip_accents="unicode",ngram_range=(1,2),min_df=3,max_features=80000,sublinear_tf=True)),
            ("classifier",CalibratedClassifierCV(LinearSVC(),cv=3))])
t=time.time();p.fit(Xtr,ytr);print('fit',time.time()-t)
pr=p.predict(Xte);print(classification_report(yte,pr,digits=4));print(confusion_matrix(yte,pr,labels=['fake','real']))
joblib.dump(p,'/tmp/ar/model_ar.joblib')
t=p.named_steps['tfidf'];c=p.named_steps['classifier'];cal=c.calibrated_classifiers_
terms=[None]*len(t.vocabulary_)
for k,v in t.vocabulary_.items(): terms[v]=k
out={"terms":"\n".join(terms),"idf":np.round(t.idf_,3).tolist(),"w":[np.round(x.estimator.coef_[0],3).tolist() for x in cal],
 "b":[float(x.estimator.intercept_[0]) for x in cal],"a":[float(x.calibrators[0].a_) for x in cal],"c":[float(x.calibrators[0].b_) for x in cal],"classes":list(c.classes_)}
json.dump(out,open('/tmp/ar/model_ar.json','w'),separators=(',',':'))
pd.DataFrame({'x':Xte.values[:300],'y':yte.values[:300]}).to_json('/tmp/ar/test300.json',orient='records',force_ascii=False)
json.dump({"proba":p.predict_proba(Xte.values[:300]).tolist(),"classes":list(c.classes_)},open('/tmp/ar/ref_ar.json','w'))
import os;print(os.path.getsize('/tmp/ar/model_ar.json')/1e6,'MB')
