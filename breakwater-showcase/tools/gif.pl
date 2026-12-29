#!/usr/bin/env perl
# Draws the README animation from surf.bin. usage: perl gif.pl <data_dir> <out.gif>
use strict; use warnings;
my ($dir,$out)=@ARGV; my ($W,$H,$BED)=(800,250,10);
my ($X0,$X1,$TOP)=(45.3,50,0.5); my ($K0,$K1)=(262,325);
open my $f,'<:raw',"$dir/surf.bin" or die; local $/; my @s=unpack 'v*',<$f>;
my %col=(paper=>[238,242,239],water=>[43,127,149],core=>[93,109,112],wall=>[226,87,43],stone=>[210,191,152],edge=>[133,116,82],bed=>[23,54,64]);
my @poly=(['stone',.03,[47.731,0],[47.79,.03],[47.889,.03],[47.95,0]],
 ['stone',.015,[48.661,.358],[48.745,.358],[48.745,.328],[48.668,.328],[48.031,0],[47.965,0]],
 ['stone',.015,[49.295,.358],[50,0],[49.934,0],[49.293,.328],[48.904,.328],[48.904,.358]],
 ['stone',.03,[48.646,.417],[48.745,.417],[48.745,.358],[48.661,.358],[47.965,0],[47.95,0],[47.889,.03]],
 ['core',0,[48.031,0],[48.668,.328],[49.293,.328],[49.934,0]],
 ['wall',0,[48.745,.328],[48.745,.457],[48.784,.457],[48.784,.368],[48.904,.368],[48.904,.328]]);
sub inside{ my($x,$y,@p)=@_; my $r=0; my $j=$#p; for my $i(0..$#p){ my($a,$b)=@{$p[$i]}; my($c,$d)=@{$p[$j]};
  $r=!$r if (($b>$y)!=($d>$y)) && $x<($c-$a)*($y-$b)/($d-$b)+$a; $j=$i } $r }
srand 7; my @stones;
for my $q(@poly){ my($n,$d,@p)=@$q; next unless $d; my @x=sort{$a<=>$b}map{$_->[0]}@p; my @y=sort{$a<=>$b}map{$_->[1]}@p; my @m;
  for(1..($x[-1]-$x[0])*$y[-1]/$d**2*40){ my($x,$y)=($x[0]+rand($x[-1]-$x[0]),rand $y[-1]);
    next unless inside($x,$y,@p); next if grep{($_->[0]-$x)**2+($_->[1]-$y)**2<($d*.86)**2}@m; push @m,[$x,$y,$d*.44] } push @stones,@m }
# class map at 2x2 supersampling; undef = open (air or water)
my ($S,@cls)=(2); my $gh=$H-$BED;
my $xw=sub{$X0+($_[0]+.5)/($W*$S)*($X1-$X0)}; my $yw=sub{($gh*$S-$_[0]-.5)/($gh*$S)*$TOP};
for my $s(@stones){ my($x,$y,$r)=@$s; my $px=$W*$S/($X1-$X0); my $py=$gh*$S/$TOP; my($cx,$cy)=(($x-$X0)*$px,$gh*$S-$y*$py);
  for my $j(int($cy-$r*$py)..int($cy+$r*$py)+1){ next if $j<0||$j>=$gh*$S; for my $i(int($cx-$r*$px)..int($cx+$r*$px)+1){ next if $i<0||$i>=$W*$S;
    my $q=(($i+.5-$cx)/($r*$px))**2+(($j+.5-$cy)/($r*$py))**2; $cls[$j][$i]=$q>.62?'edge':'stone' if $q<1 } } }
for my $q(@poly){ my($n,$d,@p)=@$q; next if $d; for my $j(0..$gh*$S-1){ my $y=$yw->($j); next if $y>.46; for my $i(int((47.9-$X0)/($X1-$X0)*$W*$S)..$W*$S-1){ $cls[$j][$i]=$n if inside($xw->($i),$y,@p) } } }
my (%pal,@pal); my @img; # 0 dry, 1 half, 2 wet
for my $w(0..2){ for my $y(0..$H-1){ my $row=''; for my $x(0..$W-1){ my @c=(0,0,0);
  for my $j(0,1){ for my $i(0,1){ my $k=$y>=$gh?'bed':$cls[$y*2+$j][$x*2+$i]; $k//=($w==2||($w==1&&$j))?'water':'paper'; $c[$_]+=$col{$k}[$_] for 0..2 } }
  my $key=join ',',map{int($_/4/9+.5)*9>255?255:int($_/4/9+.5)*9}@c; if(!exists $pal{$key}){ $pal{$key}=@pal; push @pal,$key } $row.=chr $pal{$key} } $img[$w][$y]=$row } }
die "palette ".@pal if @pal>256; push @pal,'0,0,0' while @pal<256;
sub core{ my $x=shift; $x<48.031||$x>49.934?0:$x<48.668?($x-48.031)/.637*.328:$x<49.293?.328:(49.934-$x)/.641*.328 }
sub lzw{ my $d=shift; my($cs,$next,$bits,$acc,$n,$o)=(9,258,9,0,0,''); my %t; my $emit=sub{ $acc|=$_[0]<<$n; $n+=$bits; while($n>=8){ $o.=chr($acc&255); $acc>>=8; $n-=8 } };
  $emit->(256); my @b=unpack 'C*',$d; my $p=shift @b;
  for my $c(@b){ my $k=$p<<8|$c; if(exists $t{$k}){ $p=$t{$k}; next } $emit->($p);
    if($next<4096){ $t{$k}=$next; $bits++ if $next==(1<<$bits); $next++ } else { $emit->(256); %t=(); $next=258; $bits=9 } $p=$c }
  $emit->($p); $emit->(257); $o.=chr($acc&255) if $n; my $r=chr 8; $r.=chr(length $_).$_ for unpack '(a255)*',$o; $r.chr 0 }
open my $g,'>:raw',$out or die; print $g 'GIF89a',pack('vvCCC',$W,$H,0xF7,0,0),map{pack 'C3',split /,/}@pal; print $g "\x21\xFF\x0BNETSCAPE2.0\x03\x01\x00\x00\x00";
my @prev;
for my $k($K0..$K1){ my @th; for my $x(0..$W-1){ my $q=($xw->($x*2+.5))/.05-.5; my $i=int $q; my @h; for my $c($i,$i+1){ $c=999 if $c>999; my $v=$s[$k*1000+$c]/1e4; $v||=core(($c+.5)*.05); push @h,$v }
    push @th,$gh-($h[0]+($h[1]-$h[0])*($q-$i))/$TOP*$gh }
  my($lo,$hi)=(999,0); for(@th){$lo=$_ if $_<$lo;$hi=$_ if $_>$hi} $lo=int $lo; $hi=int($hi)+1; my @fr;
  for my $y(0..$H-1){ if($y<$lo){$fr[$y]=$img[0][$y]}elsif($y>$hi){$fr[$y]=$img[2][$y]}else{ my $r=''; for my $x(0..$W-1){ my $e=$y+1-$th[$x]; $r.=substr $img[$e<.25?0:$e<.75?1:2][$y],$x,1 } $fr[$y]=$r } }
  my($a,$b)=(0,$H-1); if(@prev){ $a++ while $a<$b && $fr[$a] eq $prev[$a]; $b-- while $b>$a && $fr[$b] eq $prev[$b] } @prev=@fr;
  my $delay=$k==291?90:$k==$K1?100:9;
  print $g "\x21\xF9\x04\x04",pack('v',$delay),"\x00\x00",',',pack('vvvvC',0,$a,$W,$b-$a+1,0),lzw(join '',@fr[$a..$b]) }
print $g ';';
