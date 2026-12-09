import AppKit

// Offscreen, vector-drawn icon. No system UI or third-party image dependency.
let destination = URL(fileURLWithPath: CommandLine.arguments[1], isDirectory: true)
try FileManager.default.createDirectory(at: destination, withIntermediateDirectories: true)
let size = 1024
let colorSpace = CGColorSpaceCreateDeviceRGB()
let bitmap = CGContext(data: nil, width: size, height: size, bitsPerComponent: 8, bytesPerRow: size * 4, space: colorSpace, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
func color(_ r: CGFloat, _ g: CGFloat, _ b: CGFloat) -> CGColor { CGColor(red: r, green: g, blue: b, alpha: 1) }
let backdrop = CGPath(roundedRect: CGRect(x: 20, y: 20, width: 984, height: 984), cornerWidth: 218, cornerHeight: 218, transform: nil)
bitmap.addPath(backdrop); bitmap.clip()
let gradient = CGGradient(colorsSpace: colorSpace, colors: [color(0.12,0.20,0.25),color(0.035,0.075,0.10)] as CFArray, locations: [0,1])!
bitmap.drawLinearGradient(gradient, start: CGPoint(x: 150,y: 1024), end: CGPoint(x: 850,y:0), options: [])
bitmap.setShadow(offset: CGSize(width:0,height:-20), blur:30,color:CGColor(gray:0,alpha:0.6))
bitmap.setFillColor(CGColor(gray:0,alpha:0.35)); bitmap.fillEllipse(in: CGRect(x:210,y:120,width:610,height:160)); bitmap.setShadow(offset:.zero,blur:0,color:nil)
func roundedQuad(_ points: [CGPoint], amount: CGFloat = 0.08) -> CGPath {
    let path = CGMutablePath()
    for i in 0..<4 {
        let before=points[(i+3)%4], p=points[i], next=points[(i+1)%4]
        let a=CGPoint(x:p.x+(before.x-p.x)*amount,y:p.y+(before.y-p.y)*amount)
        let b=CGPoint(x:p.x+(next.x-p.x)*amount,y:p.y+(next.y-p.y)*amount)
        if i==0 { path.move(to:a) } else { path.addLine(to:a) }
        path.addQuadCurve(to:b,control:p)
    }
    path.closeSubpath(); return path
}
func face(_ points:[CGPoint], rgb:(CGFloat,CGFloat,CGFloat)) {
    bitmap.addPath(roundedQuad(points,amount:0.035)); bitmap.setFillColor(color(0.025,0.045,0.055)); bitmap.fillPath()
    func point(_ u:CGFloat,_ v:CGFloat)->CGPoint {
        CGPoint(x:points[0].x*(1-u)*(1-v)+points[1].x*u*(1-v)+points[2].x*u*v+points[3].x*(1-u)*v,
                y:points[0].y*(1-u)*(1-v)+points[1].y*u*(1-v)+points[2].y*u*v+points[3].y*(1-u)*v)
    }
    for row in 0..<3 { for col in 0..<3 {
        let gap:CGFloat=0.019, x=CGFloat(col)/3, y=CGFloat(row)/3
        let path=roundedQuad([point(x+gap,y+gap),point(x+1/3-gap,y+gap),point(x+1/3-gap,y+1/3-gap),point(x+gap,y+1/3-gap)],amount:0.12)
        let shade=1-CGFloat(row)*0.035
        bitmap.addPath(path); bitmap.setFillColor(color(rgb.0*shade,rgb.1*shade,rgb.2*shade)); bitmap.fillPath()
        bitmap.addPath(path); bitmap.setStrokeColor(CGColor(gray:1,alpha:0.20)); bitmap.setLineWidth(2); bitmap.strokePath()
    } }
}
face([CGPoint(x:197,y:630),CGPoint(x:512,y:817),CGPoint(x:827,y:630),CGPoint(x:512,y:443)],rgb:(0.93,0.95,0.91))
face([CGPoint(x:197,y:626),CGPoint(x:509,y:440),CGPoint(x:509,y:133),CGPoint(x:197,y:319)],rgb:(0.13,0.75,0.57))
face([CGPoint(x:515,y:440),CGPoint(x:827,y:626),CGPoint(x:827,y:319),CGPoint(x:515,y:133)],rgb:(0.95,0.31,0.25))
let image=bitmap.makeImage()!
for (name,dimension) in [("icon_16x16.png",16),("icon_16x16@2x.png",32),("icon_32x32.png",32),("icon_32x32@2x.png",64),("icon_128x128.png",128),("icon_128x128@2x.png",256),("icon_256x256.png",256),("icon_256x256@2x.png",512),("icon_512x512.png",512),("icon_512x512@2x.png",1024)] {
    let out=CGContext(data:nil,width:dimension,height:dimension,bitsPerComponent:8,bytesPerRow:dimension*4,space:colorSpace,bitmapInfo:CGImageAlphaInfo.premultipliedLast.rawValue)!
    out.interpolationQuality = .high; out.draw(image,in:CGRect(x:0,y:0,width:dimension,height:dimension))
    let representation=NSBitmapImageRep(cgImage:out.makeImage()!)
    try representation.representation(using:.png,properties:[:])!.write(to:destination.appendingPathComponent(name))
}
