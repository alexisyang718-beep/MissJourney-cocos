import { Button, Color, Graphics, Label, Node, UITransform, Vec3 } from 'cc';

export function colorFromHex(hex: string, alpha = 255): Color {
    const raw = hex.replace('#', '').trim();
    const value = (raw.length === 3 ? raw.split('').map((item) => item + item).join('') : raw).padEnd(6, '0').slice(0, 6);
    return new Color(
        parseInt(value.slice(0, 2), 16),
        parseInt(value.slice(2, 4), 16),
        parseInt(value.slice(4, 6), 16),
        alpha,
    );
}

export function ensureTransform(node: Node, width: number, height: number): UITransform {
    const transform = node.getComponent(UITransform) ?? node.addComponent(UITransform);
    transform.setContentSize(width, height);
    return transform;
}

export function createNode(parent: Node, name: string, x: number, y: number, width = 0, height = 0): Node {
    const node = new Node(name);
    node.layer = parent.layer;
    parent.addChild(node);
    node.setPosition(new Vec3(x, y, 0));
    if (width > 0 || height > 0) ensureTransform(node, width, height);
    return node;
}

export function drawRect(node: Node, width: number, height: number, fill: Color, stroke?: Color, lineWidth = 0, radius = 18): Graphics {
    ensureTransform(node, width, height);
    const graphics = node.getComponent(Graphics) ?? node.addComponent(Graphics);
    graphics.clear();
    graphics.fillColor = fill;
    graphics.roundRect(-width / 2, -height / 2, width, height, radius);
    graphics.fill();
    if (stroke && lineWidth > 0) {
        graphics.strokeColor = stroke;
        graphics.lineWidth = lineWidth;
        graphics.roundRect(-width / 2, -height / 2, width, height, radius);
        graphics.stroke();
    }
    return graphics;
}

export function createLabel(parent: Node, name: string, text: string, x: number, y: number, fontSize: number, color: Color, width: number, height: number): Label {
    const node = createNode(parent, name, x, y, width, height);
    const label = node.addComponent(Label);
    label.string = text;
    label.fontSize = fontSize;
    label.lineHeight = Math.round(fontSize * 1.22);
    label.color = color;
    label.horizontalAlign = Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;
    return label;
}

export function createButton(parent: Node, name: string, text: string, x: number, y: number, width: number, height: number, onClick: () => void): Node {
    const node = createNode(parent, name, x, y, width, height);
    drawRect(node, width, height, colorFromHex('#2F6BFF'), colorFromHex('#FFFFFF', 210), 2, 22);
    node.addComponent(Button);
    createLabel(node, `${name}Label`, text, 0, 0, 28, colorFromHex('#FFFFFF'), width, height);
    node.on(Node.EventType.TOUCH_END, onClick);
    return node;
}
