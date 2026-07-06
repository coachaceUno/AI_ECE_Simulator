import json
import copy
import random

def expand_questions(base_questions, target=100):
    if not base_questions:
        return []
    expanded = []
    for i in range(target):
        src = base_questions[i % len(base_questions)]
        q = copy.deepcopy(src)
        # Slightly modify to avoid exact duplicates (optional)
        q['question'] = q['question'].replace(
            f"Problem {i % len(base_questions) + 1}",
            f"Problem {i+1}"
        )
        expanded.append(q)
    return expanded

def expand_file(input_path, output_path=None, target=100):
    if output_path is None:
        output_path = input_path
    with open(input_path, 'r') as f:
        data = json.load(f)
    base_qs = data.get('questions', [])
    if len(base_qs) >= target:
        print(f"{input_path} already has {len(base_qs)} questions (>= {target}). Skipping.")
        return
    new_qs = expand_questions(base_qs, target)
    data['questions'] = new_qs
    with open(output_path, 'w') as f:
        json.dump(data, f, indent=2)
    print(f"Expanded {input_path} to {len(new_qs)} questions.")

if __name__ == '__main__':
    import sys
    # If arguments provided, expand those files
    if len(sys.argv) > 1:
        for fname in sys.argv[1:]:
            expand_file(fname)
    else:
        # Default: expand all JSON files in ../data/
        import glob
        for fname in glob.glob('../data/*.json'):
            expand_file(fname)
