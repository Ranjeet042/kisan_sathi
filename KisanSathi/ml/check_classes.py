from app.pipeline.classifier import get_classifier

clf = get_classifier()
print(f'Total Classes: {len(clf.classes)}')
print('\nAll Classes:')
for i, cls in enumerate(clf.classes):
    print(f'{i+1}. {cls}')
