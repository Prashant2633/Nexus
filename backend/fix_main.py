with open('backend/app/main.py', 'r') as f:
    lines = f.readlines()

# Remove lines until we hit "from contextlib"
new_lines = []
skip = True
for line in lines:
    if line.startswith('from contextlib'):
        skip = False
    if not skip:
        new_lines.append(line)

with open('backend/app/main.py', 'w') as f:
    f.writelines(new_lines)

print('main.py fixed')
print('First line now:', new_lines[0].strip())
